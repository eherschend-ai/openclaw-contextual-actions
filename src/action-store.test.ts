import { mkdtemp, readFile, stat, utimes } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { ActionStore } from "./action-store.js";

function route() {
  return {
    accountId: "account-a",
    conversationId: "-100123",
    topicId: "42",
    authorizedSenderId: "9001",
  };
}

describe("ActionStore", () => {
  it("uses >=128-bit opaque tokens within Telegram callback limits", async () => {
    const root = await mkdtemp(path.join(os.tmpdir(), "contextual-store-"));
    const store = new ActionStore(root);
    const record = await store.create({ label: "Inspect", request: "Inspect this.", route: route() });
    expect(Buffer.from(record.token, "base64url")).toHaveLength(16);
    expect(Buffer.byteLength(`ctxa:${record.token}`, "utf8")).toBeLessThanOrEqual(64);
    expect(record.token).not.toContain("Inspect");
  });

  it("creates a 0700 directory and atomic 0600 token records", async () => {
    const root = await mkdtemp(path.join(os.tmpdir(), "contextual-store-"));
    const store = new ActionStore(root);
    const record = await store.create({ label: "Inspect", request: "Private request", route: route() });
    expect((await stat(store.directory)).mode & 0o777).toBe(0o700);
    expect((await stat(store.pathFor(record.token))).mode & 0o777).toBe(0o600);
    expect(JSON.parse(await readFile(store.pathFor(record.token), "utf8"))).toMatchObject({
      request: "Private request",
    });
  });

  it("persists across store instances and lazily removes expired records", async () => {
    const root = await mkdtemp(path.join(os.tmpdir(), "contextual-store-"));
    const first = new ActionStore(root, { ttlMs: 10 });
    const record = await first.create({ label: "Inspect", request: "Inspect this.", route: route() });
    await utimes(first.pathFor(record.token), new Date(0), new Date(0));
    const second = new ActionStore(root, { now: () => record.expiresAt + 1 });
    expect(await second.lookup(record.token)).toBeUndefined();
    await expect(stat(second.pathFor(record.token))).rejects.toMatchObject({ code: "ENOENT" });
  });

  it("removes a prepared record after unsuccessful delivery", async () => {
    const root = await mkdtemp(path.join(os.tmpdir(), "contextual-store-"));
    const store = new ActionStore(root);
    const record = await store.create({ label: "Inspect", request: "Inspect this.", route: route() });
    await store.removeMany([record.token]);
    expect(await store.lookup(record.token)).toBeUndefined();
  });

  it("allows exactly one concurrent claim of a token", async () => {
    const root = await mkdtemp(path.join(os.tmpdir(), "contextual-store-"));
    const store = new ActionStore(root);
    const record = await store.create({ label: "Inspect", request: "Inspect this.", route: route() });
    const claims = await Promise.all([store.claim(record.token), store.claim(record.token)]);
    expect(claims.filter(Boolean)).toHaveLength(1);
    expect(claims.find(Boolean)).toMatchObject({ request: "Inspect this." });
    expect(await store.lookup(record.token)).toBeUndefined();
  });
});
