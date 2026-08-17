import { describe, expect, it } from "vitest";
import { resolveTrustedRoute } from "./bindings.js";

const scheduledBindings = {
  daily: {
    producer: { agentId: "reporter", cronJobId: "daily" },
    route: {
      accountId: "telegram-main",
      conversationId: "-100123",
      topicId: "42",
      authorizedSenderId: "9001",
    },
  },
};

describe("trusted route resolution", () => {
  it("captures an inbound owner route only from host context", () => {
    expect(resolveTrustedRoute({
      agentId: "main",
      sessionKey: "agent:main:telegram:topic",
      messageChannel: "telegram",
      requesterSenderId: "9001",
      senderIsOwner: true,
      deliveryContext: { channel: "telegram", accountId: "telegram-main", to: "-100123", threadId: "42" },
    }, undefined, {})).toEqual({
      accountId: "telegram-main",
      conversationId: "-100123",
      topicId: "42",
      authorizedSenderId: "9001",
    });
  });

  it("resolves a scheduled route only from an allowlisted immutable binding", () => {
    expect(resolveTrustedRoute({
      agentId: "reporter",
      sessionKey: "agent:reporter:cron:daily:run:2cb1c2e1-6997-4de9-af13-524ac97df65d",
      messageChannel: "cron",
    }, "daily", scheduledBindings)).toEqual(scheduledBindings.daily?.route);
  });

  it("rejects a binding selected by the wrong producer", () => {
    expect(() => resolveTrustedRoute({
      agentId: "other",
      sessionKey: "agent:other:cron:daily",
      messageChannel: "cron",
    }, "daily", scheduledBindings)).toThrow("not authorized for this producer");
  });

  it("rejects a scheduled session without the runtime run identity", () => {
    expect(() => resolveTrustedRoute({
      agentId: "reporter",
      sessionKey: "agent:reporter:cron:daily",
      messageChannel: "cron",
    }, "daily", scheduledBindings)).toThrow("not authorized for this producer");
  });

  it("rejects a different cron job from the same agent", () => {
    expect(() => resolveTrustedRoute({
      agentId: "reporter",
      sessionKey: "agent:reporter:cron:other:run:2cb1c2e1-6997-4de9-af13-524ac97df65d",
      messageChannel: "cron",
    }, "daily", scheduledBindings)).toThrow("not authorized for this producer");
  });

  it("rejects model-authored routing fields", () => {
    expect(() => resolveTrustedRoute({ agentId: "main" }, undefined, {}, {
      chatId: "-100999",
    })).toThrow("routing fields are not accepted");
  });
});
