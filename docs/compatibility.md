# Compatibility

The declared floor is OpenClaw `>=2026.7.1`.

OpenClaw `2026.7.1` mirrors presentation button labels into fallback text even when Telegram also renders the native keyboard. The model tool therefore supplies its contextual controls through native Telegram channel data and omits `presentation`, preventing duplicate visible labels while retaining durable delivery and callback dispatch.

This floor was derived from published stable npm artifacts, not guessed from source chronology. Artifacts `2026.6.8`, `2026.6.9`, `2026.6.10`, `2026.6.11`, `2026.6.33`, and `2026.6.34` contained interactive-handler, `MessagePresentation`, and durable-batch symbols but did not contain the Telegram `submitText` lifecycle. Stable `2026.7.1` contains all four required mechanics and is the locally installed validation target.

The package uses public focused SDK subpaths:

- `openclaw/plugin-sdk/plugin-entry`
- `openclaw/plugin-sdk/core`
- `openclaw/plugin-sdk/channel-outbound`

The package follows OpenClaw's Node range: `>=22.22.3 <23 || >=24.15.0 <25 || >=25.9.0`.

Release verification installs the packed tarball into an isolated OpenClaw state and loads its runtime contract. CI runs that proof against the floor (`2026.7.1`) and the current npm `latest`; compatibility beyond those tested points is not implied.
