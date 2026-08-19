# Architecture

## Native boundary

The plugin uses `definePluginEntry` because it registers both a tool factory and an interactive handler. The tool accepts only:

```json
{
  "message": "A complete standalone message.",
  "actions": [{ "label": "Human label", "request": "Natural-language follow-up." }],
  "routeKey": "scheduled-only-optional-key"
}
```

For an owner-authenticated inbound Telegram turn, route, account, topic, and sender come only from the host's trusted tool context. For a scheduled turn, `routeKey` selects a configured binding and the current `agentId`, configured `cronJobId`, and per-run session identity must match its immutable producer binding. The model cannot submit routing identifiers.

The tool writes one record per action, groups the callbacks two per row, and passes exactly one payload containing the original text plus Telegram's native button data to `sendDurableMessageBatch`. The payload deliberately omits `presentation`: the supported OpenClaw 2026.7.1 floor renders native controls and also mirrors their labels into presentation fallback text. Supplying native buttons directly preserves one visible body and one keyboard without changing callback ownership.

The callback handler validates OpenClaw admission plus account, sender, chat, conversation, and topic. It atomically claims the record and returns only the stored request as `submitText`. It does not clear successful buttons itself.

## Lifecycle correction

OpenClaw 2026.7.1 normally clears plugin callback buttons after `submitText` completes, but a client can retain or replay stale callback data. The plugin therefore atomically consumes a route-authorized token before submitting its request. Exactly one tap can enter reasoning; later or concurrent replays fail closed. If downstream reasoning fails after acceptance, the user must request a fresh action.

Delivery handling is explicit:

- `sent`: keep records; controls are live.
- `failed`: remove records; no durable payload completed.
- `suppressed`: remove records; the send was intentionally terminal and invisible.
- `partial_failed`: keep records because something may be visible; return a partial result that calls for receipt inspection.

With a single body-plus-native-keyboard payload, normal Telegram delivery is indivisible at the plugin boundary.

## Composition

The registered model tool creates contextual-only native Telegram controls. Programmatic domain producers can import `appendContextualBlocks`; it appends contextual typed blocks without cloning, normalizing, or rewriting existing owner blocks. Transaction callbacks are never translated into this plugin's namespace.
