import { mkdtemp, readFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import plugin from "./index.js";

describe("plugin registration", () => {
  it("keeps package and plugin manifest versions in sync", async () => {
    const [packageJson, manifest] = await Promise.all([
      readFile(new URL("../package.json", import.meta.url), "utf8"),
      readFile(new URL("../openclaw.plugin.json", import.meta.url), "utf8"),
    ]);
    expect(JSON.parse(manifest).version).toBe(JSON.parse(packageJson).version);
  });

  it("registers the optional tool factory and Telegram interactive namespace", async () => {
    const root = await mkdtemp(path.join(os.tmpdir(), "contextual-plugin-"));
    const registerTool = vi.fn();
    const registerInteractiveHandler = vi.fn();
    plugin.register({
      config: {},
      pluginConfig: { bindings: {} },
      runtime: { state: { resolveStateDir: () => root } },
      registerTool,
      registerInteractiveHandler,
      logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
    } as never);
    expect(registerTool).toHaveBeenCalledWith(expect.any(Function), {
      name: "contextual_actions_prepare",
      optional: true,
    });
    expect(registerInteractiveHandler).toHaveBeenCalledWith(expect.objectContaining({
      channel: "telegram",
      namespace: "ctxa",
      handler: expect.any(Function),
    }));
  });
});
