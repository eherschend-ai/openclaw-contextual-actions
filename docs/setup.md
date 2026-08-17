# Setup

Inbound owner turns require no route configuration. The tool is available only when OpenClaw provides an owner-authenticated Telegram tool context with a delivery route and requester sender.

Scheduled producers require an explicit plugin config binding:

```json
{
  "plugins": {
    "entries": {
      "openclaw-contextual-actions": {
        "enabled": true,
        "config": {
          "bindings": {
            "daily-summary": {
              "producer": {
                "agentId": "summary-agent",
                "cronJobId": "daily-summary"
              },
              "route": {
                "accountId": "default",
                "conversationId": "-1001234567890",
                "topicId": "42",
                "authorizedSenderId": "123456789"
              }
            }
          }
        }
      }
    }
  }
}
```

These values are examples, not live identifiers. Bind one route key to one exact agent and cron job plus the intended Telegram sender. OpenClaw supplies and the plugin validates the per-run session suffix. Do not place route values in prompts or tool arguments.

Allowlist the optional `contextual_actions_prepare` tool only where contextual Telegram output is wanted. Restart the Gateway after install or config changes, then use runtime inspection before any Telegram canary.
