import type { OpenClawPluginToolContext } from "openclaw/plugin-sdk/plugin-entry";
import type { TrustedRoute } from "./contracts.js";

export type ScheduledBinding = {
  producer: { agentId: string; cronJobId: string };
  route: TrustedRoute;
};
export type ScheduledBindings = Record<string, ScheduledBinding>;

function text(value: unknown): string | undefined {
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function normalizeTelegramTarget(value: string): string {
  const match = /^(?:telegram|tg):(?:group:)?(-?\d+)(?::(?:topic:)?\d+)?$/iu.exec(value);
  return match?.[1] ?? value;
}

export function resolveTrustedRoute(
  context: OpenClawPluginToolContext,
  routeKey: string | undefined,
  bindings: ScheduledBindings,
  untrustedRouting?: unknown,
): TrustedRoute {
  if (untrustedRouting !== undefined) throw new Error("routing fields are not accepted");
  const inboundTo = text(context.deliveryContext?.to);
  if (
    context.messageChannel === "telegram"
    && context.deliveryContext?.channel === "telegram"
    && inboundTo
    && text(context.requesterSenderId)
    && context.senderIsOwner === true
  ) {
    if (routeKey) throw new Error("routeKey is not accepted for inbound Telegram turns");
    const topicId = text(context.deliveryContext.threadId);
    return {
      accountId: text(context.deliveryContext.accountId) ?? text(context.agentAccountId) ?? "default",
      conversationId: normalizeTelegramTarget(inboundTo),
      ...(topicId ? { topicId } : {}),
      authorizedSenderId: context.requesterSenderId!.trim(),
    };
  }
  if (!routeKey) throw new Error("trusted Telegram route unavailable");
  const binding = bindings[routeKey];
  if (!binding) throw new Error("scheduled route binding is not configured");
  const sessionKey = text(context.sessionKey);
  const scheduledPrefix = `agent:${binding.producer.agentId}:cron:${binding.producer.cronJobId}:run:`;
  const runId = sessionKey?.startsWith(scheduledPrefix)
    ? sessionKey.slice(scheduledPrefix.length)
    : undefined;
  if (
    text(context.agentId) !== binding.producer.agentId
    || !runId
    || runId.includes(":")
  ) {
    throw new Error("scheduled route binding is not authorized for this producer");
  }
  return { ...binding.route };
}
