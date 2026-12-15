import { readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { PlaidError } from "./errors";
import type { Cipher } from "./cipher";

const FILE = "plaid-items.json";

export interface StoredItem {
  id: string;
  institution: string;
  token: string;
  cursor: string;
  needsLogin?: boolean;
}

export function createPlaidStore(rootDir: string, cipher: Cipher) {
  const file = path.join(rootDir, FILE);
  const tokens = new Map<string, string>();
  let queue: Promise<unknown> = Promise.resolve();

  async function list(): Promise<StoredItem[]> {
    let raw: string;
    try {
      raw = await readFile(file, "utf-8");
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === "ENOENT") return [];
      throw err;
    }
    try {
      return (JSON.parse(raw) as { items: StoredItem[] }).items.filter((i) => typeof i.id === "string" && typeof i.token === "string");
    } catch {
      throw new PlaidError(`${FILE} is damaged. Restore it or delete it, then connect your banks again.`, 500);
    }
  }

  function update(fn: (items: StoredItem[]) => StoredItem[]): Promise<void> {
    const run = queue.then(async () => {
      const items = fn(await list());
      const tmp = `${file}.tmp`;
      await writeFile(tmp, JSON.stringify({ items }, null, 2), { encoding: "utf-8", mode: 0o600 });
      await rename(tmp, file);
    });
    queue = run.catch(() => undefined);
    return run;
  }

  async function get(id: string): Promise<StoredItem> {
    const item = (await list()).find((i) => i.id === id);
    if (!item) throw new PlaidError("That bank is not connected", 404);
    return item;
  }

  async function tokenOf(item: StoredItem): Promise<string> {
    const token = tokens.get(item.id) ?? (await cipher.decrypt(item.token));
    tokens.set(item.id, token);
    return token;
  }

  async function add(id: string, institution: string, token: string): Promise<void> {
    const sealed = await cipher.encrypt(token);
    await update((items) => [...items.filter((i) => i.id !== id), { id, institution, token: sealed, cursor: "" }]);
    tokens.set(id, token);
  }

  const patch = (id: string, change: Partial<Pick<StoredItem, "cursor" | "needsLogin">>) =>
    update((items) => items.map((i) => (i.id === id ? { ...i, ...change } : i)));

  async function remove(id: string): Promise<void> {
    await update((items) => items.filter((i) => i.id !== id));
    tokens.delete(id);
  }

  return { list, get, tokenOf, add, patch, remove };
}
