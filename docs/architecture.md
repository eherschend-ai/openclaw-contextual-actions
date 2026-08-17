# Architecture

## Native boundary

The plugin uses `definePluginEntry` because it registers both a tool factory and an interactive handler. The tool accepts only:

```json
{
  "message": "A complete standalone message.",
  "actions": [{
    "label": "Human label",
    "request": "Natural-language follow-up.",
    "context": { "recordId": "stable-locator", "revision": 3 }
  }],
  "routeKey": "scheduled-only-optional-key"
}
```

For an owner-authenticated inbound Telegram turn, route, account, topic, and sender come only from the host's trusted tool context. For a scheduled turn, `routeKey` selects a configured binding and the current `agentId`, configured `cronJobId`, and per-run session identity must match its immutable producer binding. The model cannot submit routing identifiers.

`context` is optional. It is one flat object whose values are strings, finite numbers, booleans, or null. Keys are sorted deterministically and the complete contextual reasoning input is capped at 8 KiB of UTF-8. Nested structures and non-finite numbers are rejected.

The tool writes one record per action, including optional context on that existing record, creates canonical typed callback blocks, and passes exactly one payload containing both text and presentation to `sendDurableMessageBatch`. Context never enters that Telegram payload. There is no second renderer or Telegram transport.

The callback handler validates OpenClaw admission plus account, sender, chat, conversation, and topic. It atomically claims the record. A context-free record returns the exact stored request as `submitText`. A contextual record returns `OPENCLAW_CONTEXTUAL_ACTION_V1`, a newline, and compact deterministic JSON containing only `request` and `context`. It does not clear successful buttons itself.

## Lifecycle correction

OpenClaw 2026.7.1 normally clears plugin callback buttons after `submitText` completes, but a client can retain or replay stale callback data. The plugin therefore atomically consumes a route-authorized token before submitting its request. Exactly one tap can enter reasoning; later or concurrent replays fail closed. If downstream reasoning fails after acceptance, the user must request a fresh action.

Delivery handling is explicit:

- `sent`: keep records; controls are live.
- `failed`: remove records; no durable payload completed.
- `suppressed`: remove records; the send was intentionally terminal and invisible.
- `partial_failed`: keep records because something may be visible; return a partial result that calls for receipt inspection.

With a single body-plus-presentation payload, normal Telegram delivery is indivisible at the plugin boundary.

## Composition

The registered model tool creates contextual-only presentations. Programmatic domain producers can import `appendContextualBlocks`; it appends contextual blocks without cloning, normalizing, or rewriting existing owner blocks. Transaction callbacks are never translated into this plugin's namespace.
