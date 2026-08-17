# OpenClaw Contextual Actions

A small community OpenClaw plugin that lets a model add useful, situation-specific Telegram buttons to a complete message. Buttons shorten the next turn and make useful follow-ups visible. A tap submits the stored natural-language request through OpenClaw's normal reasoning path; it is a new user request, not an approval. The plugin never performs a business transaction.

For example, after explaining a deployment failure, the model could offer **Show the failing check**, **Draft a fix**, and **Explain the risk**. Those labels and requests come from that situation. There is no global action catalog, and zero actions is valid when there is no honest useful next step.

An action may also carry a small flat context object when normal reasoning needs stable locators from the producing turn. Values are strings, finite numbers, booleans, or null. Context is stored privately with the action and is not placed in Telegram text, presentation, callbacks, tool results, or normal logs.

## What it owns

- One optional tool, `contextual_actions_prepare`.
- Trusted inbound route capture or an immutable configured scheduled binding.
- 128-bit opaque callback tokens in private local storage.
- Atomic single-use acceptance so stale or concurrent callback replays cannot repeat reasoning.
- Typed `MessagePresentation` callback buttons, chunked two per row.
- One Telegram interactive namespace whose successful result is `{ submitText }`.

OpenClaw still owns delivery, admission, reasoning, and post-success button clearing. This plugin owns contextual-token replay rejection. Domain plugins still own Send, Approve, Cancel, payment, deletion, and every other transaction.

## Install

After publication:

```bash
openclaw plugins install openclaw-contextual-actions@0.2.0 --pin
```

From this checkout:

```bash
npm ci
npm test
npm run build
npm pack
openclaw plugins install ./openclaw-contextual-actions-0.2.0.tgz
openclaw plugins inspect openclaw-contextual-actions --runtime --json
```

Restart the Gateway that serves Telegram after installing or changing the plugin. The tool is optional, so allowlist `contextual_actions_prepare` for the intended agent/tool policy.

Every accepted action is single-use. If reasoning fails after a tap is accepted, create a fresh action rather than replaying the old callback.

The npm package and formal `v0.2.0` release have not yet been published.

See [setup](docs/setup.md), [architecture](docs/architecture.md), [producer integration](docs/producer-integration.md), [security and privacy](docs/security-privacy.md), [compatibility](docs/compatibility.md), [troubleshooting](docs/troubleshooting.md), and [releasing](docs/releasing.md).
