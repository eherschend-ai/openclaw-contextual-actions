# Security and privacy

- Callback values use 16 random bytes encoded as base64url and remain within Telegram's 64-byte `callback_data` limit.
- Records live under the OpenClaw state directory at `plugins/openclaw-contextual-actions/contextual-actions`.
- The record directory is forced to mode `0700`. Each record is written through a unique temporary file at `0600`, synced, chmodded, and atomically renamed.
- Records contain the request, label, optional flat scalar context, expiry, and minimum account/conversation/topic/sender binding. They persist across Gateway restart and expire after 24 hours.
- Optional context is capped as part of an 8-KiB UTF-8 reasoning input. It appears only in the private action record and the accepted reasoning turn, never in Telegram text, presentation, callback data, tool results, or normal logs.
- Expired records are removed lazily during lookup and creation.
- Interrupted writes or claims can leave store-owned `.tmp` or `.claimed` transient files; stale transient files are aged out lazily when later actions are prepared.
- Normal plugin operation emits no request text, token, message body, or raw route logs.
- Invalid, missing, expired, unauthorized, or route-mismatched callbacks perform no transaction.
- Storage lookup failures before acceptance remain retryable and do not clear the button.
- A route-authorized token is atomically consumed before its request enters reasoning, preventing stale-client and concurrent replay. A downstream failure requires a fresh action.

Anyone who can read the OpenClaw state directory or execute installed plugin code is already inside the local operator trust boundary. Protect that host and its backups accordingly.
