# Compatibility

The declared floor is OpenClaw `>=2026.7.1`.

This floor was derived from published stable npm artifacts, not guessed from source chronology. Artifacts `2026.6.8`, `2026.6.9`, `2026.6.10`, `2026.6.11`, `2026.6.33`, and `2026.6.34` contained interactive-handler, `MessagePresentation`, and durable-batch symbols but did not contain the Telegram `submitText` lifecycle. Stable `2026.7.1` contains all four required mechanics and is the locally installed validation target.

The package uses public focused SDK subpaths:

- `openclaw/plugin-sdk/plugin-entry`
- `openclaw/plugin-sdk/core`
- `openclaw/plugin-sdk/channel-outbound`

The package requires Node `>=22.22.3`. The implemented and packaged matrix currently proves OpenClaw 2026.7.1 only; later stable releases remain a future CI/test obligation, not a current claim.
