import { describe, expect, it } from "vitest";
import {
  CALLBACK_PREFIX,
  normalizePrepareInput,
  renderContextualBlocks,
  appendContextualBlocks,
} from "./contracts.js";

describe("contextual action contracts", () => {
  it("accepts arbitrary human labels and natural-language requests", () => {
    const input = normalizePrepareInput({
      message: "The comparison is ready. The full facts are included here.",
      actions: [
        { label: "Show the tradeoff", request: "Compare the two options by lifetime cost." },
      ],
    });
    expect(input.actions[0]).toEqual({
      label: "Show the tradeoff",
      request: "Compare the two options by lifetime cost.",
    });
  });

  it("accepts flat scalar context and sorts its keys deterministically", () => {
    const input = normalizePrepareInput({
      message: "The comparison is ready.",
      actions: [{
        label: "Send it",
        request: "Send this exact email.",
        context: { zulu: null, count: 2, approved: true, alpha: "approval-123" },
      }],
    });
    expect(input.actions[0]).toEqual({
      label: "Send it",
      request: "Send this exact email.",
      context: { alpha: "approval-123", approved: true, count: 2, zulu: null },
    });
    expect(Object.keys(input.actions[0]?.context ?? {})).toEqual([
      "alpha",
      "approved",
      "count",
      "zulu",
    ]);
  });

  it("preserves special JSON object keys as ordinary context data", () => {
    const context = JSON.parse('{"__proto__":"record-value","constructor":"type-value"}');
    const input = normalizePrepareInput({
      message: "Ready.",
      actions: [{ label: "Inspect", request: "Inspect it.", context }],
    });
    expect(Object.keys(input.actions[0]?.context ?? {})).toEqual(["__proto__", "constructor"]);
    expect(input.actions[0]?.context?.["__proto__"]).toBe("record-value");
  });

  it.each([
    ["nested object", { nested: { value: "no" } }],
    ["nested array", { nested: ["no"] }],
    ["nonfinite NaN", { number: Number.NaN }],
    ["nonfinite Infinity", { number: Number.POSITIVE_INFINITY }],
  ])("rejects %s context", (_name, context) => {
    expect(() => normalizePrepareInput({
      message: "Ready.",
      actions: [{ label: "Inspect", request: "Inspect it.", context }],
    })).toThrow(/context/u);
  });

  it("rejects contextual reasoning input larger than 8 KiB in UTF-8", () => {
    expect(() => normalizePrepareInput({
      message: "Ready.",
      actions: [{
        label: "Inspect",
        request: "Inspect it.",
        context: { exact: "🧱".repeat(3_000) },
      }],
    })).toThrow("contextual reasoning input exceeds 8192 UTF-8 bytes");
  });

  it("allows zero actions with a complete standalone message", () => {
    expect(normalizePrepareInput({ message: "No honest follow-up is useful.", actions: [] }).actions)
      .toEqual([]);
  });

  it("does not impose an eight-action total cap", () => {
    const actions = Array.from({ length: 11 }, (_, index) => ({
      label: `Choice ${index + 1}`,
      request: `Investigate choice ${index + 1}.`,
    }));
    expect(normalizePrepareInput({ message: "Eleven distinct choices are available.", actions }).actions)
      .toHaveLength(11);
  });

  it("renders two typed callback buttons per block", () => {
    const records = Array.from({ length: 5 }, (_, index) => ({
      token: `token-${index}`,
      label: `Choice ${index}`,
    }));
    const blocks = renderContextualBlocks(records);
    expect(blocks.map((block) => block.buttons.length)).toEqual([2, 2, 1]);
    expect(blocks[0]?.buttons[0]?.action).toEqual({
      type: "callback",
      value: `${CALLBACK_PREFIX}token-0`,
    });
    expect(blocks[0]?.buttons[0]).not.toHaveProperty("value");
  });

  it("requires a non-empty standalone message", () => {
    expect(() => normalizePrepareInput({ message: "   ", actions: [] })).toThrow(
      "message is required",
    );
  });

  it("preserves domain-owned blocks exactly when appending contextual blocks", () => {
    const ownerBlock = {
      type: "buttons" as const,
      buttons: [{ label: "Approve", action: { type: "callback" as const, value: "owner:exact" } }],
    };
    const before = JSON.stringify(ownerBlock);
    const result = appendContextualBlocks({ tone: "warning", blocks: [ownerBlock] }, [
      { type: "buttons", buttons: [] },
    ]);
    expect(JSON.stringify(result.blocks[0])).toBe(before);
    expect(result.blocks[0]).toBe(ownerBlock);
  });
});
