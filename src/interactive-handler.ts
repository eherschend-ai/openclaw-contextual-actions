import type { ActionStore } from "./action-store.js";
import { contextualReasoningInput, type StoredAction } from "./contracts.js";

type InteractiveContext = {
  accountId?: string;
  senderId?: string;
  conversationId: string;
  parentConversationId?: string;
  threadId?: string | number;
  auth: { isAuthorizedSender: boolean };
  callback: { payload: string; chatId?: string };
  respond: {
    reply(params: { text: string }): Promise<void>;
    clearButtons(): Promise<void>;
  };
};
type Logger = { warn?: (message: string) => void; error?: (message: string) => void };

function normalized(value: unknown): string | undefined {
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  return typeof value === "string" && value.trim() ? value.trim() : undefined;
}

function tokenFromPayload(payload: string): string | undefined {
  return /^[A-Za-z0-9_-]{22}$/u.test(payload) ? payload : undefined;
}

function routeMatches(action: StoredAction, context: InteractiveContext): boolean {
  const { route } = action;
  if ((normalized(context.accountId) ?? "default") !== route.accountId) return false;
  if (normalized(context.senderId) !== route.authorizedSenderId) return false;
  if (normalized(context.callback.chatId) !== route.conversationId) return false;
  const expectedConversation = route.topicId ? `${route.conversationId}:topic:${route.topicId}` : route.conversationId;
  if (normalized(context.conversationId) !== expectedConversation) return false;
  if (normalized(context.threadId) !== route.topicId) return false;
  if (route.topicId && normalized(context.parentConversationId) !== route.conversationId) return false;
  return true;
}

async function unavailable(context: InteractiveContext, clear: boolean): Promise<{ handled: true }> {
  if (clear) await context.respond.clearButtons().catch(() => undefined);
  await context.respond.reply({ text: "That action is missing, expired, or unavailable here. Nothing was run." });
  return { handled: true };
}

export function createInteractiveHandler(store: ActionStore, _logger?: Logger) {
  return async (context: InteractiveContext): Promise<{ handled: true; submitText?: string }> => {
    if (!context.auth.isAuthorizedSender) {
      await context.respond.reply({ text: "This action is not authorized for this sender. Nothing was run." });
      return { handled: true };
    }
    const token = tokenFromPayload(context.callback.payload);
    if (!token) return unavailable(context, false);
    let action: StoredAction | undefined;
    try {
      action = await store.lookup(token);
    } catch {
      await context.respond.reply({ text: "That action could not be checked right now. Nothing was run. Please try again." });
      return { handled: true };
    }
    if (!action) return unavailable(context, true);
    if (!routeMatches(action, context)) return unavailable(context, false);
    // Route-check before claiming so a callback from the wrong route cannot burn
    // a valid action. Records are immutable and tokens are never reused.
    try {
      action = await store.claim(token);
    } catch {
      await context.respond.reply({ text: "That action could not be accepted right now. Nothing was run." });
      return { handled: true };
    }
    if (!action) return unavailable(context, true);
    if (!routeMatches(action, context)) return unavailable(context, false);
    return {
      handled: true,
      submitText: action.context === undefined
        ? action.request
        : contextualReasoningInput(action.request, action.context),
    };
  };
}
