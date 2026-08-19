# Producer integration

## Model-facing use

Give the tool one complete message and a flat list of useful actions. Labels and requests should come from the present situation, not a global catalog. Zero actions is valid. There is no plugin total-action cap; OpenClaw and Telegram remain free to enforce real provider limits and surface a clear send failure.

Do not call another message send for the same card. The tool sends one body-plus-native-keyboard payload.

## Scheduled use

The model may choose only a configured `routeKey`. The plugin compares the active host-supplied `agentId` and runtime session key against the configured cron job identity, including OpenClaw's per-run suffix, before resolving account, conversation, topic, and authorized sender.

## Mixed transactional presentations

Transactional controls remain owned by their domain plugin. A programmatic producer may import `appendContextualBlocks(existingPresentation, contextualBlocks)`. Existing block objects and serialized content are preserved and contextual blocks are appended. Never wrap an owner's callback in `ctxa`, and never use a natural-language contextual action as an approval or transaction.
