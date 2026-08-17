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
