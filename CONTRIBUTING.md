# Contributing

Keep this plugin small and transport-native. Changes should preserve these boundaries:

- contextual actions submit natural-language follow-ups through OpenClaw reasoning;
- the plugin never executes approvals, payments, sends, deletes, or other transactions;
- routes come from trusted host context or immutable configured bindings, never model input;
- Telegram presentation and delivery stay with OpenClaw;
- labels and requests remain situation-specific, with no global action catalog or arbitrary total cap.

Before opening a pull request, run:

```bash
npm ci
npm run verify
```

Add focused tests before changing behavior. Do not commit callback records, bot configuration, route identifiers, Telegram receipts, local paths, or secrets. Security reports belong in a private GitHub security advisory, not a public issue.
