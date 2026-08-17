# Releasing

Publishing an npm package, Git tag, or GitHub Release is a separate maintainer approval gate.

## Release-candidate proof

From a clean `main` checkout:

```bash
npm ci
npm run verify
npm audit --omit=dev
npm publish --dry-run
git diff --check
git status --short
```

`npm run verify` runs the focused test suite, TypeScript validation, `npm pack`, an artifact allowlist, installation into isolated OpenClaw home/state/config paths, and runtime inspection. The verifier removes its temporary state.

Before publishing, confirm all of these values agree:

- `package.json` and `openclaw.plugin.json` version;
- changelog heading and proposed Git tag;
- package name availability on npm;
- GitHub destination `eherschend-ai/openclaw-contextual-actions`;
- OpenClaw compatibility floor and CI matrix.

## First public release

After explicit approval, push the already-reviewed commit and tag:

```bash
git push origin main
git tag -a v0.2.0 -m "openclaw-contextual-actions 0.2.0"
git push origin v0.2.0
```

Then authenticate to the intended npm account, verify it, and publish exactly the tested package. Create the GitHub release only after npm accepts the package:

```bash
npm whoami
npm publish --access public
gh release create v0.2.0 --verify-tag --title "openclaw-contextual-actions 0.2.0" --notes-from-tag
```

Do not rebuild or edit between the final verification and publish. npm runs `prepack`; compare the published integrity and file list with a fresh local `npm pack --json` result.

## Post-publish verification

Use a new isolated state, not the development checkout or live bot:

```bash
npm view openclaw-contextual-actions@0.2.0 version dist.integrity engines peerDependencies repository --json
openclaw plugins install openclaw-contextual-actions@0.2.0 --pin
openclaw plugins inspect openclaw-contextual-actions --runtime --json
```

Confirm status `loaded`, version `0.2.0`, one optional `contextual_actions_prepare` tool, no diagnostics, and an installed source under the isolated extensions directory. Then confirm the GitHub release tarball and npm package contain no source tests, state, routes, receipts, local paths, or secrets.

## Rollback

If the package has a functional defect, stop recommending it, publish a fixed patch, and deprecate the bad version:

```bash
npm deprecate openclaw-contextual-actions@0.2.0 "Use <fixed-version>: <brief reason>"
```

If sensitive material is published, rotate the affected credential or route first, contact npm support as needed, and follow npm's unpublish policy. Deleting a GitHub release or npm version does not remove bytes already downloaded. Prefer a corrective release and permanent public advisory unless legal or secret exposure requires removal.

For consumers, rollback means restoring their prior OpenClaw config, restarting the serving Gateway, verifying the tool/handler is absent, and uninstalling the plugin only after confirming no other agent depends on it.
