# Troubleshooting

## Plugin visible but handler or tool missing

Run `openclaw plugins inspect openclaw-contextual-actions --runtime --json`, confirm the manifest tool contract, then restart the actual Gateway process serving Telegram. Static plugin listing is not a live Gateway probe.

## Tool unavailable

Confirm the optional tool is allowlisted. Inbound use also requires an owner-authenticated Telegram context. Scheduled use requires a valid `routeKey`, the configured producer `agentId` and `cronJobId`, and OpenClaw's matching per-run session identity.

## Action says unavailable

The token may be expired, missing, malformed, or bound to another account, sender, chat, or topic. Nothing was run. Create a new card from the correct route.

## Action says it could not be checked

Storage lookup failed before the action was accepted. The plugin leaves the control retryable. Repair local state access and retry. Once an authorized action is accepted, its token is single-use even if downstream reasoning later fails.

## Partial delivery

Do not automatically resend. Inspect the native delivery receipt because something may already be visible. Token records remain valid specifically to avoid visible dead controls.
