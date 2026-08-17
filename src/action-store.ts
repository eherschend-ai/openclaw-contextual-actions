import crypto from "node:crypto";
import { chmod, mkdir, open, readFile, readdir, rename, rm, stat } from "node:fs/promises";
import path from "node:path";
import {
  contextualReasoningInput,
  normalizeContextualActionContext,
  type ContextualActionInput,
  type StoredAction,
  type TrustedRoute,
} from "./contracts.js";

const TOKEN_PATTERN = /^[A-Za-z0-9_-]{22}$/u;
const DEFAULT_TTL_MS = 24 * 60 * 60 * 1000;
const TRANSIENT_PATTERN = /^[A-Za-z0-9_-]{22}\.json\.\d+\.[a-f0-9]{8}\.(?:tmp|claimed)$/u;
const TRANSIENT_SAFETY_FLOOR_MS = 60 * 1000;
type StoreOptions = { ttlMs?: number; now?: () => number; randomBytes?: (size: number) => Buffer };
type CreateInput = ContextualActionInput & { route: TrustedRoute };

function isStoredAction(value: unknown): value is StoredAction {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const record = value as Partial<StoredAction>;
  return typeof record.token === "string" && TOKEN_PATTERN.test(record.token)
    && typeof record.label === "string" && Boolean(record.label)
    && typeof record.request === "string" && Boolean(record.request)
    && typeof record.createdAt === "number" && Number.isFinite(record.createdAt)
    && typeof record.expiresAt === "number" && Number.isFinite(record.expiresAt)
    && (record.context === undefined || storedContextIsValid(record.request, record.context))
    && Boolean(record.route) && typeof record.route?.accountId === "string"
    && typeof record.route?.conversationId === "string"
    && typeof record.route?.authorizedSenderId === "string";
}

function storedContextIsValid(request: string | undefined, context: unknown): boolean {
  if (typeof request !== "string" || !context || typeof context !== "object" || Array.isArray(context)) {
    return false;
  }
  const entries = Object.entries(context);
  if (entries.some(([, value]) => value !== null
    && typeof value !== "string"
    && typeof value !== "boolean"
    && !(typeof value === "number" && Number.isFinite(value)))) return false;
  try {
    contextualReasoningInput(request, context as ContextualActionInput["context"] & object);
    return true;
  } catch {
    return false;
  }
}

export class ActionStore {
  readonly directory: string;
  readonly #ttlMs: number;
  readonly #now: () => number;
  readonly #randomBytes: (size: number) => Buffer;

  constructor(root: string, options: StoreOptions = {}) {
    this.directory = path.join(root, "contextual-actions");
    this.#ttlMs = options.ttlMs ?? DEFAULT_TTL_MS;
    this.#now = options.now ?? Date.now;
    this.#randomBytes = options.randomBytes ?? crypto.randomBytes;
  }

  pathFor(token: string): string {
    if (!TOKEN_PATTERN.test(token)) throw new Error("invalid action token");
    return path.join(this.directory, `${token}.json`);
  }

  async #ensureDirectory(): Promise<void> {
    await mkdir(this.directory, { recursive: true, mode: 0o700 });
    await chmod(this.directory, 0o700);
  }

  async create(input: CreateInput): Promise<StoredAction> {
    const context = input.context === undefined
      ? undefined
      : normalizeContextualActionContext(input.context);
    if (context !== undefined) contextualReasoningInput(input.request, context);
    await this.#ensureDirectory();
    await this.cleanupExpired();
    for (let attempt = 0; attempt < 4; attempt += 1) {
      const token = this.#randomBytes(16).toString("base64url");
      const createdAt = this.#now();
      const record: StoredAction = {
        token,
        label: input.label,
        request: input.request,
        ...(context === undefined ? {} : { context }),
        createdAt,
        expiresAt: createdAt + this.#ttlMs,
        route: { ...input.route },
      };
      const target = this.pathFor(token);
      const temporary = `${target}.${process.pid}.${this.#randomBytes(4).toString("hex")}.tmp`;
      let handle;
      try {
        handle = await open(temporary, "wx", 0o600);
        await handle.writeFile(JSON.stringify(record), "utf8");
        await handle.sync();
        await handle.close();
        handle = undefined;
        await chmod(temporary, 0o600);
        await rename(temporary, target);
        return record;
      } catch (error) {
        await handle?.close().catch(() => undefined);
        await rm(temporary, { force: true }).catch(() => undefined);
        if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
      }
    }
    throw new Error("could not allocate a unique action token");
  }

  async lookup(token: string): Promise<StoredAction | undefined> {
    if (!TOKEN_PATTERN.test(token)) return undefined;
    try {
      const parsed: unknown = JSON.parse(await readFile(this.pathFor(token), "utf8"));
      if (!isStoredAction(parsed) || parsed.token !== token) return undefined;
      if (parsed.expiresAt <= this.#now()) {
        await rm(this.pathFor(token), { force: true });
        return undefined;
      }
      return parsed;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined;
      throw error;
    }
  }

  /** Atomically takes a token out of circulation before its request is submitted. */
  async claim(token: string): Promise<StoredAction | undefined> {
    if (!TOKEN_PATTERN.test(token)) return undefined;
    const target = this.pathFor(token);
    const claimed = `${target}.${process.pid}.${this.#randomBytes(4).toString("hex")}.claimed`;
    try {
      await rename(target, claimed);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return undefined;
      throw error;
    }
    try {
      const parsed: unknown = JSON.parse(await readFile(claimed, "utf8"));
      if (!isStoredAction(parsed) || parsed.token !== token || parsed.expiresAt <= this.#now()) return undefined;
      return parsed;
    } finally {
      await rm(claimed, { force: true }).catch(() => undefined);
    }
  }

  async removeMany(tokens: readonly string[]): Promise<void> {
    await Promise.all(tokens.filter((token) => TOKEN_PATTERN.test(token)).map(
      (token) => rm(this.pathFor(token), { force: true }),
    ));
  }

  async listTokens(): Promise<string[]> {
    try {
      return (await readdir(this.directory)).filter((entry) => entry.endsWith(".json"))
        .map((entry) => entry.slice(0, -5)).filter((token) => TOKEN_PATTERN.test(token));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
      throw error;
    }
  }

  async #cleanupStaleTransients(): Promise<void> {
    let entries: string[];
    try {
      entries = await readdir(this.directory);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return;
      throw error;
    }
    const cutoff = this.#now() - Math.max(this.#ttlMs, TRANSIENT_SAFETY_FLOOR_MS);
    for (const entry of entries) {
      if (!TRANSIENT_PATTERN.test(entry)) continue;
      const target = path.join(this.directory, entry);
      try {
        const details = await stat(target);
        if (details.isFile() && details.mtimeMs <= cutoff) await rm(target, { force: true });
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
      }
    }
  }

  async cleanupExpired(): Promise<void> {
    for (const token of await this.listTokens()) await this.lookup(token);
    await this.#cleanupStaleTransients();
  }
}
