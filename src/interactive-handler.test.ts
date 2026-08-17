import { mkdtemp } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { ActionStore } from "./action-store.js";
import { createInteractiveHandler } from "./interactive-handler.js";

const route = {
  accountId: "account-a",
  conversationId: "-100123",
  topicId: "42",
  authorizedSenderId: "9001",
};

async function fixture(context?: Record<string, string | number | boolean | null>) {
  const root = await mkdtemp(path.join(os.tmpdir(), "contextual-handler-"));
  const store = new ActionStore(root);
  const record = await store.create({
    label: "Explain",
    request: "Explain why this changed.",
    ...(context ? { context } : {}),
    route,
  });
  const reply = vi.fn(async () => undefined);
  const clearButtons = vi.fn(async () => undefined);
  const base = {
    accountId: "account-a",
    senderId: "9001",
    conversationId: "-100123:topic:42",
    parentConversationId: "-100123",
    threadId: "42",
    auth: { isAuthorizedSender: true },
    // OpenClaw dispatches only the namespace suffix to the matched handler.
    callback: { payload: record.token, chatId: "-100123" },
    respond: { reply, clearButtons },
  };
  return { store, record, base, reply, clearButtons, handler: createInteractiveHandler(store) };
}

describe("contextual callback handler", () => {
  it("returns the stored request through submitText without clearing buttons itself", async () => {
    const { handler, base, clearButtons } = await fixture();
    await expect(handler(base)).resolves.toEqual({ handled: true, submitText: "Explain why this changed." });
    expect(clearButtons).not.toHaveBeenCalled();
  });

  it("submits deterministic compact V1 reasoning input when context exists", async () => {
    const { handler, base } = await fixture({ zulu: null, approved: true, alpha: "approval-123" });
    await expect(handler(base)).resolves.toEqual({
      handled: true,
      submitText: "OPENCLAW_CONTEXTUAL_ACTION_V1\n"
        + '{"request":"Explain why this changed.","context":{"alpha":"approval-123","approved":true,"zulu":null}}',
    });
  });

  it("consumes an accepted token and rejects a replay", async () => {
    const { handler, base, reply } = await fixture();
    expect((await handler(base)).submitText).toBe("Explain why this changed.");
    expect(await handler(base)).toEqual({ handled: true });
    expect(reply).toHaveBeenCalledWith(expect.objectContaining({ text: expect.stringContaining("Nothing was run") }));
  });

  it.each([
    ["unauthorized sender", { auth: { isAuthorizedSender: false } }],
    ["wrong account", { accountId: "other" }],
    ["wrong sender", { senderId: "9002" }],
    ["wrong chat", { conversationId: "-100999:topic:42", callback: { chatId: "-100999" } }],
    ["wrong topic", { conversationId: "-100123:topic:99", threadId: "99" }],
  ])("fails closed for %s", async (_name, override) => {
    const { handler, base, reply } = await fixture();
    const ctx = { ...base, ...override, callback: { ...base.callback, ...((override as {callback?: object}).callback ?? {}) } };
    expect(await handler(ctx)).toEqual({ handled: true });
    expect(reply).toHaveBeenCalledWith(expect.objectContaining({ text: expect.stringContaining("Nothing was run") }));
  });

  it("does not consume a context action on a wrong route", async () => {
    const { handler, base } = await fixture({ approval: "exact-123" });
    await expect(handler({ ...base, senderId: "9002" })).resolves.toEqual({ handled: true });
    await expect(handler(base)).resolves.toEqual({
      handled: true,
      submitText: "OPENCLAW_CONTEXTUAL_ACTION_V1\n"
        + '{"request":"Explain why this changed.","context":{"approval":"exact-123"}}',
    });
    await expect(handler(base)).resolves.toEqual({ handled: true });
  });

  it.each(["not valid!", "missing-token", "other:token"])(
    "fails closed for missing or malformed payload %s",
    async (payload) => {
      const { handler, base, reply } = await fixture();
      expect(await handler({ ...base, callback: { ...base.callback, payload } })).toEqual({ handled: true });
      expect(reply).toHaveBeenCalled();
    },
  );

  it("does not log requests, tokens, or raw routes", async () => {
    const { store, base } = await fixture({ privateLocator: "approval-123" });
    const logger = { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() };
    await createInteractiveHandler(store, logger)(base);
    expect(JSON.stringify(logger)).not.toContain("Explain why this changed");
    expect(JSON.stringify(logger)).not.toContain("approval-123");
    expect(logger.info).not.toHaveBeenCalled();
    expect(logger.debug).not.toHaveBeenCalled();
  });
});
