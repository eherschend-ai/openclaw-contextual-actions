# Live Telegram canary (approval required)

This is a reusable operator procedure, not an automated test. It changes a live OpenClaw configuration and sends a real Telegram message, so use a private owner-controlled route and obtain approval first.

1. Record the current OpenClaw version, config hash, plugin inventory, Gateway PID, and a backup of the exact config file.
2. Install the already-inspected local tarball into the live managed plugin root and enable only `openclaw-contextual-actions`; do not change any domain callback owner.
3. Allowlist only `contextual_actions_prepare` for one test agent and bind one owner-controlled private Telegram route. Restart the serving Gateway once.
4. Confirm runtime inspection registers the tool contract and `ctxa` interactive namespace after restart.
5. Send exactly one canary card: `Contextual actions canary <timestamp>. No business action is authorized.` with buttons `Explain canary` -> `Explain what this canary proves and what it does not prove.` and `Show bindings` -> `Describe the account, conversation, topic, and sender checks without revealing their raw values.`
6. Read back the Telegram message and assert one body, one keyboard, two typed callbacks in one row, and no duplicate raw message.
7. Tap `Explain canary` once. Assert one normal agent turn receives the exact stored request, the response says no business action ran, and OpenClaw clears the keyboard only after successful processing.
8. Replay the same callback after success and confirm it returns the unavailable response without submitting the request again. Also issue two concurrent callbacks in the automated store test and confirm exactly one claim succeeds.
9. Verify no domain tool call, external send other than the canary reply, business-state write, or transaction callback occurred. Verify the token file uses `0600` and contains the expected route binding.
10. Roll back the canary-only changes by restoring the config backup, restarting the Gateway, confirming the test allowlist/binding is absent from the live runtime, and removing only canary-created state after preserving the receipt bundle. Do not remove the plugin when it was already installed before the canary.

Success requires the sent-message receipt, callback update id, synthetic inbound turn receipt, final reply receipt, post-success keyboard readback, zero business mutations, and rollback inspection. Separate operator approval is required before step 2 or any Telegram send.
