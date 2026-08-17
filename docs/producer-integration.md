# Producer integration

## Model-facing use

Give the tool one complete message and a flat list of useful actions. Labels and requests should come from the present situation, not a global catalog. An action may include optional flat scalar `context` when its reasoning turn needs stable locators that should not be reconstructed from prose. Keep it minimal; it is data for normal reasoning, not authorization or a trusted claim. Zero actions is valid. There is no plugin total-action cap; OpenClaw and Telegram remain free to enforce real provider limits and surface a clear send failure.

```json
{
  "message": "The comparison is ready.",
  "actions": [{
    "label": "Review source",
    "request": "Review the exact source behind this comparison.",
    "context": { "recordId": "comparison-123", "revision": 3 }
  }]
}
```

Context accepts only strings, finite numbers, booleans, and null. The final V1 reasoning input is deterministically encoded and limited to 8 KiB of UTF-8. Do not place routes, callback tokens, timestamps, tool instructions, or secrets in context.

Do not call another message send for the same card. The tool sends one body-plus-presentation payload.

## Scheduled use

The model may choose only a configured `routeKey`. The plugin compares the active host-supplied `agentId` and runtime session key against the configured cron job identity, including OpenClaw's per-run suffix, before resolving account, conversation, topic, and authorized sender.

## Mixed transactional presentations

Transactional controls remain owned by their domain plugin. A programmatic producer may import `appendContextualBlocks(existingPresentation, contextualBlocks)`. Existing block objects and serialized content are preserved and contextual blocks are appended. Never wrap an owner's callback in `ctxa`, and never use a natural-language contextual action as an approval or transaction.
