import { lstat, mkdir, mkdtemp, readFile, stat, symlink, utimes, writeFile } from "node:fs/promises";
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

  it("persists optional context across restart and returns it from a single claim", async () => {
    const root = await mkdtemp(path.join(os.tmpdir(), "contextual-store-"));
    const first = new ActionStore(root);
    const record = await first.create({
      label: "Send",
      request: "Send this exact email.",
      context: { payloadHash: "abc123", shortId: 4182 },
      route: route(),
    });
    const second = new ActionStore(root);
    await expect(second.lookup(record.token)).resolves.toMatchObject({
      context: { payloadHash: "abc123", shortId: 4182 },
    });
    await expect(second.claim(record.token)).resolves.toMatchObject({
      context: { payloadHash: "abc123", shortId: 4182 },
    });
    await expect(first.claim(record.token)).resolves.toBeUndefined();
  });

  it.each([
    ["nested context", { nested: { value: "no" } }],
    ["nonfinite context", { number: Number.NaN }],
    ["oversized context", { exact: "🧱".repeat(3_000) }],
  ])("rejects %s before writing a record", async (_name, context) => {
    const root = await mkdtemp(path.join(os.tmpdir(), "contextual-store-"));
    const store = new ActionStore(root);
    await expect(store.create({
      label: "Inspect",
      request: "Inspect it.",
      context,
      route: route(),
    } as never)).rejects.toThrow();
    await expect(store.listTokens()).resolves.toEqual([]);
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

  it("lazily removes stale crash-orphaned transients while preserving recent and unknown files", async () => {
    const root = await mkdtemp(path.join(os.tmpdir(), "contextual-store-"));
    const now = 10_000_000;
    const store = new ActionStore(root, { ttlMs: 10, now: () => now });
    const validRecord = await store.create({ label: "Inspect", request: "Keep this.", route: route() });
    await mkdir(store.directory, { recursive: true });
    const token = "AAAAAAAAAAAAAAAAAAAAAA";
    const staleTemporary = path.join(store.directory, `${token}.json.123.deadbeef.tmp`);
    const staleClaimed = path.join(store.directory, `${token}.json.123.deadbeef.claimed`);
    const recentTemporary = path.join(store.directory, `${token}.json.456.cafebabe.tmp`);
    const recentClaimed = path.join(store.directory, `${token}.json.456.cafebabe.claimed`);
    const unknown = path.join(store.directory, "unrelated.tmp");
    for (const file of [staleTemporary, staleClaimed, recentTemporary, recentClaimed, unknown]) {
      await writeFile(file, "orphan", "utf8");
    }
    await utimes(staleTemporary, new Date(now - 2 * 60 * 60 * 1000), new Date(now - 2 * 60 * 60 * 1000));
    await utimes(staleClaimed, new Date(now - 2 * 60 * 60 * 1000), new Date(now - 2 * 60 * 60 * 1000));

    await store.cleanupExpired();

    await expect(stat(staleTemporary)).rejects.toMatchObject({ code: "ENOENT" });
    await expect(stat(staleClaimed)).rejects.toMatchObject({ code: "ENOENT" });
    await expect(stat(recentTemporary)).resolves.toBeDefined();
    await expect(stat(recentClaimed)).resolves.toBeDefined();
    await expect(stat(unknown)).resolves.toBeDefined();
    await expect(store.lookup(validRecord.token)).resolves.toMatchObject({ request: "Keep this." });
  });

  it("tolerates a transient disappearing before its metadata is read", async () => {
    const root = await mkdtemp(path.join(os.tmpdir(), "contextual-store-"));
    const store = new ActionStore(root, { ttlMs: 10, now: () => 10_000_000 });
    await mkdir(store.directory, { recursive: true });
    const token = "AAAAAAAAAAAAAAAAAAAAAA";
    const transient = path.join(store.directory, `${token}.json.123.deadbeef.tmp`);
    await symlink(path.join(root, "already-disappeared"), transient);

    await expect(Promise.all([store.cleanupExpired(), store.cleanupExpired()])).resolves.toHaveLength(2);
    expect((await lstat(transient)).isSymbolicLink()).toBe(true);
  });
});
