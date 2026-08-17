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

For an owner-authenticated inbound Telegram turn, route, account, topic, and sender come only from the host's trusted tool context. For a scheduled turn, `routeKey` selects a configured binding and the current `agentId` plus exact `sessionKey` must match its immutable producer binding. The model cannot submit routing identifiers.

The tool writes one record per action, creates canonical typed callback blocks, and passes exactly one payload containing both text and presentation to `sendDurableMessageBatch`. There is no second renderer or Telegram transport.

The callback handler validates OpenClaw admission plus account, sender, chat, conversation, and topic. It returns only the stored request as `submitText`. It does not delete the token on lookup or clear successful buttons itself.

## Lifecycle correction

OpenClaw 2026.7.1 clears plugin callback buttons only after `submitText` successfully enters and completes normal processing. If admission skips the synthetic turn or processing fails, OpenClaw leaves the button retryable. Tokens therefore remain usable until expiry. A repeated callback can repeat reasoning, but cannot directly repeat a transaction because this namespace has no transaction implementation.

Delivery handling is explicit:

- `sent`: keep records; controls are live.
- `failed`: remove records; no durable payload completed.
- `suppressed`: remove records; the send was intentionally terminal and invisible.
- `partial_failed`: keep records because something may be visible; return a partial result that calls for receipt inspection.

With a single body-plus-presentation payload, normal Telegram delivery is indivisible at the plugin boundary.

## Composition

The registered model tool creates contextual-only presentations. Programmatic domain producers can import `appendContextualBlocks`; it appends contextual blocks without cloning, normalizing, or rewriting existing owner blocks. Transaction callbacks are never translated into this plugin's namespace.
