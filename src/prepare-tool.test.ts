import { mkdtemp } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { ActionStore } from "./action-store.js";
import { createPrepareTool } from "./prepare-tool.js";

const toolContext = {
  agentId: "main",
  sessionKey: "agent:main:telegram:topic",
  messageChannel: "telegram",
  requesterSenderId: "9001",
  senderIsOwner: true,
  deliveryContext: { channel: "telegram", accountId: "account-a", to: "-100123", threadId: "42" },
};

async function makeTool(status: "sent" | "failed" | "suppressed" | "partial_failed") {
  const root = await mkdtemp(path.join(os.tmpdir(), "contextual-prepare-"));
  const store = new ActionStore(root);
  const send = vi.fn(async () => status === "sent" || status === "suppressed"
    ? { status, receipt: { messageIds: ["1"] }, payloadOutcomes: [] }
    : { status, error: new Error(status), receipt: { messageIds: status === "partial_failed" ? ["1"] : [] }, payloadOutcomes: [] });
  const tool = createPrepareTool({ config: {}, store, bindings: {}, context: toolContext, send });
  return { root, store, send, tool };
}

const input = {
  message: "The result is ready and fully described here.",
  actions: [{ label: "Explain", request: "Explain the result." }],
};

describe("contextual_actions_prepare", () => {
  it("sends one native payload containing body and typed presentation", async () => {
    const { tool, send } = await makeTool("sent");
    const result = await tool.execute("call-1", input);
    expect(send).toHaveBeenCalledOnce();
    expect(send.mock.calls[0]?.[0].payloads).toHaveLength(1);
    expect(send.mock.calls[0]?.[0].payloads[0]).toMatchObject({
      text: input.message,
      presentation: { blocks: [{ type: "buttons" }] },
    });
    expect(result.details).toMatchObject({ ok: true, deliveryStatus: "sent", actionCount: 1 });
  });

  it("keeps context out of delivery, presentation, callbacks, and tool results", async () => {
    const { tool, send } = await makeTool("sent");
    const context = { payloadHash: "secret-hash", shortId: 4182 };
    const result = await tool.execute("call-1", {
      message: "The exact email is ready.",
      actions: [{ label: "Send", request: "Send this exact email.", context }],
    });
    const deliveryAndResult = JSON.stringify({ sent: send.mock.calls, result });
    expect(deliveryAndResult).not.toContain("secret-hash");
    expect(deliveryAndResult).not.toContain("4182");
    expect(deliveryAndResult).not.toContain("payloadHash");
    expect(deliveryAndResult).not.toContain("Send this exact email.");
    expect(result.details).toEqual({ ok: true, deliveryStatus: "sent", actionCount: 1 });
  });

  it.each(["failed", "suppressed"] as const)("removes tokens after %s delivery", async (status) => {
    const { tool, store } = await makeTool(status);
    const result = await tool.execute("call-1", input);
    expect(result.details).toMatchObject({ ok: false, deliveryStatus: status });
    expect(await store.listTokens()).toEqual([]);
  });

  it("retains tokens and reports partial when delivery is partial_failed", async () => {
    const { tool, store } = await makeTool("partial_failed");
    const result = await tool.execute("call-1", input);
    expect(result.details).toMatchObject({ ok: false, partial: true, deliveryStatus: "partial_failed" });
    expect(await store.listTokens()).toHaveLength(1);
  });

  it("sends a zero-action message without a presentation or token state", async () => {
    const { tool, store, send } = await makeTool("sent");
    const result = await tool.execute("call-1", { message: "Nothing further is needed.", actions: [] });
    expect(send.mock.calls[0]?.[0].payloads[0]).toEqual({ text: "Nothing further is needed." });
    expect(await store.listTokens()).toEqual([]);
    expect(result.details).toMatchObject({ actionCount: 0 });
  });
});
