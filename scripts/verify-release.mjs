import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

const projectRoot = path.resolve(import.meta.dirname, "..");
const temporaryRoot = await mkdtemp(path.join(os.tmpdir(), "openclaw-contextual-actions-release-"));
const stateDir = path.join(temporaryRoot, "state");
const configPath = path.join(temporaryRoot, "openclaw.json");
const openclawBin = path.join(projectRoot, "node_modules", ".bin", process.platform === "win32" ? "openclaw.cmd" : "openclaw");
const isolatedEnv = {
  ...process.env,
  OPENCLAW_HOME: path.join(temporaryRoot, "home"),
  OPENCLAW_STATE_DIR: stateDir,
  OPENCLAW_CONFIG_PATH: configPath,
};

function run(command, args, options = {}) {
  return execFileSync(command, args, {
    cwd: projectRoot,
    env: isolatedEnv,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
    ...options,
  });
}

try {
  await writeFile(configPath, "{}\n", { mode: 0o600 });
  const packageJson = JSON.parse(await readFile(path.join(projectRoot, "package.json"), "utf8"));
  const manifest = JSON.parse(await readFile(path.join(projectRoot, "openclaw.plugin.json"), "utf8"));
  assert.equal(manifest.version, packageJson.version, "package and manifest versions must match");

  const pack = JSON.parse(run("npm", ["pack", "--json", "--pack-destination", temporaryRoot]));
  assert.equal(pack.length, 1, "npm pack must create exactly one archive");
  const artifact = pack[0];
  const paths = artifact.files.map((file) => file.path);
  for (const required of ["package.json", "openclaw.plugin.json", "dist/index.js", "README.md", "LICENSE"]) {
    assert(paths.includes(required), `packed artifact is missing ${required}`);
  }
  const forbidden = paths.filter((entry) =>
    /(^|\/)(?:src|node_modules|state|coverage|\.git)(?:\/|$)/u.test(entry)
    || /(?:^|\/).*\.(?:test|spec)\.[cm]?[jt]sx?$/u.test(entry)
    || /(?:^|\/)(?:\.env|openclaw\.json|config-audit\.jsonl)$/u.test(entry)
  );
  assert.deepEqual(forbidden, [], `packed artifact contains forbidden paths: ${forbidden.join(", ")}`);

  const archive = path.join(temporaryRoot, artifact.filename);
  const archiveText = run("tar", ["-xOf", archive]);
  const sensitivePatterns = [
    /\/Users\//u,
    /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/u,
    /\b(?:gh[pousr]_[A-Za-z0-9]{20,}|sk-[A-Za-z0-9]{20,})\b/u,
    /\b\d{8,10}:[A-Za-z0-9_-]{35}\b/u,
  ];
  assert.equal(sensitivePatterns.some((pattern) => pattern.test(archiveText)), false, "packed artifact contains sensitive-looking content");

  run(openclawBin, ["plugins", "install", archive]);
  const inspection = JSON.parse(run(openclawBin, [
    "plugins", "inspect", "openclaw-contextual-actions", "--runtime", "--json",
  ]));
  assert.equal(inspection.plugin?.status, "loaded");
  assert.equal(inspection.plugin?.activated, true);
  assert.equal(inspection.plugin?.version, packageJson.version);
  assert.deepEqual(inspection.plugin?.toolNames, ["contextual_actions_prepare"]);
  assert.deepEqual(inspection.diagnostics, []);
  assert.equal(inspection.tools?.[0]?.optional, true);
  assert.match(inspection.plugin?.source ?? "", new RegExp(`${path.sep}extensions${path.sep}openclaw-contextual-actions${path.sep}dist${path.sep}index\\.js$`, "u"));

  let interactiveRegistration;
  const installedPlugin = (await import(pathToFileURL(inspection.plugin.source).href)).default;
  installedPlugin.register({
    config: {},
    pluginConfig: { bindings: {} },
    runtime: { state: { resolveStateDir: () => stateDir } },
    logger: {},
    registerTool: () => undefined,
    registerInteractiveHandler: (registration) => { interactiveRegistration = registration; },
  });
  assert.equal(interactiveRegistration?.channel, "telegram");
  assert.equal(interactiveRegistration?.namespace, "ctxa");
  assert.equal(typeof interactiveRegistration?.handler, "function");

  process.stdout.write(JSON.stringify({
    ok: true,
    package: `${packageJson.name}@${packageJson.version}`,
    packedFiles: paths.length,
    packedBytes: artifact.size,
    installedStatus: inspection.plugin.status,
    diagnostics: inspection.diagnostics.length,
    interactiveNamespace: interactiveRegistration.namespace,
  }, null, 2) + "\n");
} finally {
  await rm(temporaryRoot, { recursive: true, force: true });
}
