# Changelog

## 0.1.4 - Release candidate

- Keep native Telegram button labels out of the visible message body.
- Atomically consume an authorized contextual action before normal reasoning starts.
- Reject stale and concurrent callback replays without consuming wrong-route taps.
- Accept OpenClaw's namespace-stripped callback payload contract.
- Authenticate scheduled runs by configured agent and cron job identity.
- Validate package and plugin manifest version parity.
- Lazily age out stale store-owned transient files left by interrupted writes or claims.
- Remove an unused production dependency from the published package.

This is the first proposed public release.
