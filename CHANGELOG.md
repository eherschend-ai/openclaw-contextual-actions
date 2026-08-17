# Changelog

## 0.2.0 - Release candidate

- Add optional flat scalar context to individual contextual actions.
- Submit contextual taps as compact deterministic `OPENCLAW_CONTEXTUAL_ACTION_V1` reasoning input while preserving the exact legacy request for context-free actions.
- Reject nested, non-finite, or larger-than-8-KiB contextual reasoning input.
- Persist context on the existing private single-use action record without changing callbacks, routing, delivery, or presentation.

## 0.1.4 - Release candidate

- Atomically consume an authorized contextual action before normal reasoning starts.
- Reject stale and concurrent callback replays without consuming wrong-route taps.
- Accept OpenClaw's namespace-stripped callback payload contract.
- Authenticate scheduled runs by configured agent and cron job identity.
- Validate package and plugin manifest version parity.
- Lazily age out stale store-owned transient files left by interrupted writes or claims.
- Remove an unused production dependency from the published package.

This is the first proposed public release.
