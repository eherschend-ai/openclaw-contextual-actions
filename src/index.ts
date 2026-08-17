import path from "node:path";
import { buildJsonPluginConfigSchema } from "openclaw/plugin-sdk/core";
import {
  definePluginEntry,
  type AnyAgentTool,
  type OpenClawPluginApi,
  type OpenClawPluginDefinition,
} from "openclaw/plugin-sdk/plugin-entry";
import { sendDurableMessageBatch } from "openclaw/plugin-sdk/channel-outbound";
import { ActionStore } from "./action-store.js";
import type { ScheduledBindings } from "./bindings.js";
import { createInteractiveHandler } from "./interactive-handler.js";
import { createPrepareTool } from "./prepare-tool.js";

const configJsonSchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    bindings: {
      type: "object",
      default: {},
      additionalProperties: {
        type: "object",
        additionalProperties: false,
        required: ["producer", "route"],
        properties: {
          producer: {
            type: "object",
            additionalProperties: false,
            required: ["agentId", "cronJobId"],
            properties: {
              agentId: { type: "string", minLength: 1 },
              cronJobId: { type: "string", minLength: 1 },
            },
          },
          route: {
            type: "object",
            additionalProperties: false,
            required: ["accountId", "conversationId", "authorizedSenderId"],
            properties: {
              accountId: { type: "string", minLength: 1 },
              conversationId: { type: "string", minLength: 1 },
              topicId: { type: "string", minLength: 1 },
              authorizedSenderId: { type: "string", minLength: 1 },
            },
          },
        },
      },
    },
  },
} as const;
const PLUGIN_ID = "openclaw-contextual-actions";

function bindingsFrom(api: OpenClawPluginApi): ScheduledBindings {
  const candidate = api.pluginConfig?.bindings;
  return candidate && typeof candidate === "object" && !Array.isArray(candidate)
    ? candidate as ScheduledBindings
    : {};
}

const plugin: OpenClawPluginDefinition = definePluginEntry({
  id: PLUGIN_ID,
  name: "OpenClaw Contextual Actions",
  description: "Route-bound contextual Telegram follow-up actions that re-enter normal reasoning.",
  configSchema: buildJsonPluginConfigSchema(configJsonSchema),
  register(api) {
    const stateRoot = path.join(api.runtime.state.resolveStateDir(), "plugins", PLUGIN_ID);
    const store = new ActionStore(stateRoot);
    const bindings = bindingsFrom(api);
    api.registerTool(
      (context) => createPrepareTool({
        config: api.config,
        store,
        bindings,
        context,
        send: (params) => sendDurableMessageBatch(
          params as Parameters<typeof sendDurableMessageBatch>[0],
        ),
      }) as unknown as AnyAgentTool,
      { name: "contextual_actions_prepare", optional: true },
    );
    api.registerInteractiveHandler({
      channel: "telegram",
      namespace: "ctxa",
      handler: (context: unknown) => createInteractiveHandler(store, api.logger)(context as never),
    });
  },
});

export default plugin;

export { ActionStore } from "./action-store.js";
export { appendContextualBlocks, renderContextualBlocks } from "./contracts.js";
export type {
  ContextualActionContext,
  ContextualActionInput,
  MessagePresentation,
  TrustedRoute,
} from "./contracts.js";
