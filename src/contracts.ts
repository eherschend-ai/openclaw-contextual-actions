export const CALLBACK_PREFIX = "ctxa:";
export const CALLBACK_DATA_MAX_BYTES = 64;

export type ContextualActionInput = { label: string; request: string };
export type PrepareInput = { message: string; actions: ContextualActionInput[]; routeKey?: string };
export type TrustedRoute = {
  accountId: string;
  conversationId: string;
  topicId?: string;
  authorizedSenderId: string;
};
export type StoredAction = ContextualActionInput & {
  token: string;
  createdAt: number;
  expiresAt: number;
  route: TrustedRoute;
};
export type ButtonsBlock = {
  type: "buttons";
  buttons: Array<{ label: string; action: { type: "callback"; value: string } }>;
};
export type MessagePresentation = {
  tone?: "info" | "success" | "warning" | "danger" | "neutral";
  blocks: Array<Record<string, unknown>>;
};

function object(value: unknown): Record<string, unknown> | undefined {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : undefined;
}

function boundedString(value: unknown, field: string, maximum: number): string {
  if (typeof value !== "string" || !value.trim()) throw new Error(`${field} is required`);
  const normalized = value.trim();
  if ([...normalized].length > maximum) throw new Error(`${field} exceeds ${maximum} characters`);
  return normalized;
}

export function normalizePrepareInput(value: unknown): PrepareInput {
  const input = object(value);
  if (!input) throw new Error("input must be an object");
  const allowed = new Set(["message", "actions", "routeKey"]);
  const unsupported = Object.keys(input).find((key) => !allowed.has(key));
  if (unsupported) throw new Error(`unsupported field: ${unsupported}`);
  const message = boundedString(input.message, "message", 4096);
  if (!Array.isArray(input.actions)) throw new Error("actions must be an array");
  const seenLabels = new Set<string>();
  const actions = input.actions.map((rawAction, index): ContextualActionInput => {
    const action = object(rawAction);
    if (!action) throw new Error(`actions[${index}] must be an object`);
    const actionAllowed = new Set(["label", "request"]);
    const actionUnsupported = Object.keys(action).find((key) => !actionAllowed.has(key));
    if (actionUnsupported) throw new Error(`unsupported action field: ${actionUnsupported}`);
    const label = boundedString(action.label, `actions[${index}].label`, 64);
    const labelKey = label.toLocaleLowerCase("en-US");
    if (seenLabels.has(labelKey)) throw new Error(`duplicate action label: ${label}`);
    seenLabels.add(labelKey);
    return { label, request: boundedString(action.request, `actions[${index}].request`, 1200) };
  });
  const routeKey = input.routeKey === undefined ? undefined : boundedString(input.routeKey, "routeKey", 64);
  return { message, actions, ...(routeKey ? { routeKey } : {}) };
}

export function callbackValue(token: string): string {
  const value = `${CALLBACK_PREFIX}${token}`;
  if (Buffer.byteLength(value, "utf8") > CALLBACK_DATA_MAX_BYTES) {
    throw new Error("generated callback exceeds Telegram callback_data limit");
  }
  return value;
}

export function renderContextualBlocks(
  records: ReadonlyArray<Pick<StoredAction, "token" | "label">>,
): ButtonsBlock[] {
  const blocks: ButtonsBlock[] = [];
  for (let index = 0; index < records.length; index += 2) {
    blocks.push({
      type: "buttons",
      buttons: records.slice(index, index + 2).map((record) => ({
        label: record.label,
        action: { type: "callback", value: callbackValue(record.token) },
      })),
    });
  }
  return blocks;
}

/** Appends controls without cloning, normalizing, or rewriting domain-owned blocks. */
export function appendContextualBlocks(
  presentation: MessagePresentation,
  contextualBlocks: readonly ButtonsBlock[],
): MessagePresentation {
  return { ...presentation, blocks: [...presentation.blocks, ...contextualBlocks] };
}
