import type { OpenClawPluginToolContext } from "openclaw/plugin-sdk/plugin-entry";
import type { ActionStore } from "./action-store.js";
import { resolveTrustedRoute, type ScheduledBindings } from "./bindings.js";
import { normalizePrepareInput, renderContextualBlocks, type StoredAction } from "./contracts.js";

type DeliveryResult =
  | { status: "sent" | "suppressed"; receipt?: unknown; payloadOutcomes?: unknown[] }
  | { status: "failed" | "partial_failed"; error: unknown; receipt?: unknown; payloadOutcomes?: unknown[] };
type Send = (params: Record<string, unknown>) => Promise<DeliveryResult>;
type PrepareToolOptions = {
  config: unknown;
  store: ActionStore;
  bindings: ScheduledBindings;
  context: OpenClawPluginToolContext;
  send: Send;
};

function toolResult(details: Record<string, unknown>) {
  return { content: [{ type: "text" as const, text: JSON.stringify(details) }], details };
}

export function createPrepareTool(options: PrepareToolOptions) {
  return {
    name: "contextual_actions_prepare",
    label: "Prepare contextual Telegram actions",
    description: "Send one complete standalone Telegram message with optional situation-specific follow-up actions. Each action tap returns its natural-language request through normal OpenClaw reasoning. Use zero actions when no honest useful follow-up exists. Do not supply routing identifiers or use this for transactions.",
    parameters: {
      type: "object",
      additionalProperties: false,
      required: ["message", "actions"],
      properties: {
        message: { type: "string", minLength: 1, maxLength: 4096 },
        actions: {
          type: "array",
          items: {
            type: "object",
            additionalProperties: false,
            required: ["label", "request"],
            properties: {
              label: { type: "string", minLength: 1, maxLength: 64 },
              request: { type: "string", minLength: 1, maxLength: 1200 },
            },
          },
        },
        routeKey: { type: "string", minLength: 1, maxLength: 64 },
      },
    },
    execute: async (_toolCallId: string, rawInput: unknown) => {
      let records: StoredAction[] = [];
      try {
        const input = normalizePrepareInput(rawInput);
        const route = resolveTrustedRoute(options.context, input.routeKey, options.bindings);
        for (const action of input.actions) records.push(await options.store.create({ ...action, route }));
        const contextualBlocks = renderContextualBlocks(records);
        const payload = contextualBlocks.length > 0
          ? {
              text: input.message,
              channelData: {
                telegram: {
                  buttons: contextualBlocks.map((block) => block.buttons.map((button) => ({
                    text: button.label,
                    callback_data: button.action.value,
                  }))),
                },
              },
            }
          : { text: input.message };
        const delivery = await options.send({
          cfg: options.config,
          channel: "telegram",
          to: route.conversationId,
          accountId: route.accountId,
          ...(route.topicId ? { threadId: route.topicId } : {}),
          payloads: [payload],
        });
        if (delivery.status === "sent") {
          return toolResult({ ok: true, deliveryStatus: "sent", actionCount: records.length });
        }
        if (delivery.status === "partial_failed") {
          return toolResult({
            ok: false,
            partial: true,
            deliveryStatus: "partial_failed",
            actionCount: records.length,
            recovery: "Prepared actions remain valid because a payload may be visible.",
          });
        }
        await options.store.removeMany(records.map((record) => record.token));
        return toolResult({ ok: false, deliveryStatus: delivery.status, actionCount: 0 });
      } catch (error) {
        await options.store.removeMany(records.map((record) => record.token));
        return toolResult({
          ok: false,
          blocked: true,
          blocker: "contextual_actions_unavailable",
          detail: error instanceof Error ? error.message : String(error),
        });
      }
    },
  };
}
