# OpenClaw Contextual Actions

A small OpenClaw plugin that lets a model add useful, situation-specific Telegram buttons to a complete message. A tap submits the stored natural-language request through OpenClaw's normal inbound reasoning path. The plugin never performs a business transaction.

## What it owns

- One optional tool, `contextual_actions_prepare`.
- Trusted inbound route capture or an immutable configured scheduled binding.
- 128-bit opaque callback tokens in private local storage.
- Atomic single-use acceptance so stale or concurrent callback replays cannot repeat reasoning.
- Typed `MessagePresentation` callback buttons, chunked two per row.
- One Telegram interactive namespace whose successful result is `{ submitText }`.

OpenClaw still owns delivery, admission, reasoning, and post-success button clearing. This plugin owns contextual-token replay rejection. Domain plugins still own Send, Approve, Cancel, payment, deletion, and every other transaction.

## Install from a local package

```bash
npm ci
npm test
npm run build
npm pack
openclaw plugins install ./openclaw-contextual-actions-0.1.3.tgz
openclaw plugins inspect openclaw-contextual-actions --runtime --json
```

Restart the Gateway that serves Telegram after installing or changing the plugin. The tool is optional, so allowlist `contextual_actions_prepare` for the intended agent/tool policy.

No package or repository has been published by this project.

See [setup](docs/setup.md), [architecture](docs/architecture.md), [producer integration](docs/producer-integration.md), [security and privacy](docs/security-privacy.md), [compatibility](docs/compatibility.md), and [troubleshooting](docs/troubleshooting.md).
