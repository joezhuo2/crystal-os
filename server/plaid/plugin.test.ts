import { createServer, type Server } from "node:http";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createPlaidMiddleware } from "./plugin";
import { windowsCipher } from "./secret";

const realFetch = globalThis.fetch;
const cipher = { encrypt: async (s: string) => `sealed(${Buffer.from(s).toString("hex")})`, decrypt: async (s: string) => Buffer.from(s.slice(7, -1), "hex").toString() };
const account = { account_id: "a", name: "Chequing", mask: "785", type: "depository", balances: { current: 10, iso_currency_code: "CAD" } };
const tx = (id: string, over = {}) => ({ transaction_id: id, account_id: "a", amount: 5, date: "2026-12-12", authorized_date: "2026-12-10", name: "TIMS 1", merchant_name: "Tim Hortons", iso_currency_code: "CAD", pending: false, personal_finance_category: { detailed: "FOOD" }, ...over });
const page = (over = {}) => ({ accounts: [account], added: [], modified: [], removed: [], next_cursor: "c1", has_more: false, transactions_update_status: "HISTORICAL_UPDATE_COMPLETE", ...over });

let dir: string;
let server: Server;
let base: string;
let sent: { route: string; body: Record<string, unknown> }[];
let replies: Record<string, (unknown | (() => unknown))[]>;
let user: { id: string } | null;

beforeEach(async () => {
  dir = await mkdtemp(path.join(tmpdir(), "plaid-"));
  sent = [];
  user = { id: "u" };
  replies = {
    "/link/token/create": [{ link_token: "lt", hosted_link_url: "https://secure.plaid.com/hl/x" }],
    "/link/token/get": [{ link_sessions: [{ finished_at: "now", results: { item_add_results: [{ public_token: "pt", institution: { name: "BMO" } }] } }] }],
    "/item/public_token/exchange": [{ access_token: "access-secret", item_id: "i1" }],
  };
  vi.stubGlobal("AbortSignal", { timeout: () => undefined });
  vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
    if (!String(url).includes("plaid.com")) return realFetch(url, init);
    const route = new URL(url).pathname;
    sent.push({ route, body: JSON.parse(String(init?.body)) });
    const queue = replies[route] ?? [];
    const reply = (queue.length > 1 ? queue.shift() : queue[0]) as { error_code?: string };
    return new Response(JSON.stringify(reply), { status: reply.error_code ? 400 : 200 });
  });
  const middleware = createPlaidMiddleware({ clientId: "id", secret: "s", rootDir: dir, cipher }, (async () => user) as never);
  server = createServer((req, res) => middleware(req as never, res, () => res.end()));
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/plaid`;
});

afterEach(async () => {
  vi.unstubAllGlobals();
  await new Promise((resolve) => server.close(resolve));
  await rm(dir, { recursive: true, force: true });
});

const post = async (route: string, body: unknown = {}) => {
  const res = await realFetch(`${base}${route}`, { method: "POST", body: JSON.stringify(body) });
  return { status: res.status, body: await res.json() };
};
const connect = async () => {
  await post("/link");
  return post("/link/finish", { linkToken: "lt" });
};

it("refuses callers without the local token", async () => {
  user = null;
  expect((await post("/sync")).status).toBe(401);
});

it("connects a bank read-only and stores its token encrypted", async () => {
  expect((await connect()).body).toEqual({ state: "connected" });
  expect(sent[0].body).toMatchObject({ products: ["transactions"], hosted_link: {} });
  const file = await readFile(path.join(dir, "plaid-items.json"), "utf-8");
  expect(file).not.toContain("access-secret");
  const status = await (await realFetch(`${base}/status`)).json();
  expect(status).toEqual({ configured: true, banks: [{ id: "i1", institution: "BMO", needsLogin: false }] });
});

it("waits while the sign-in is open and reports a closed one", async () => {
  replies["/link/token/get"] = [{ link_sessions: [{ finished_at: null }] }, { link_sessions: [{ finished_at: "now", results: null }] }];
  expect((await post("/link/finish", { linkToken: "lt" })).body.state).toBe("waiting");
  expect((await post("/link/finish", { linkToken: "lt" })).body.state).toBe("closed");
});

it("reads every page, drops pending rows and only moves the cursor on commit", async () => {
  await connect();
  replies["/transactions/sync"] = [page({ added: [tx("1"), tx("2", { pending: true })], has_more: true, next_cursor: "half" }), page({ added: [tx("3")], removed: [{ transaction_id: "0" }], next_cursor: "full" })];
  const { banks } = (await post("/sync")).body;
  expect(banks[0]).toMatchObject({ id: "i1", cursor: "full", ready: true, removed: ["0"], accounts: [{ id: "a", mask: "785", current: 10 }] });
  expect(banks[0].transactions).toMatchObject([{ id: "1", name: "Tim Hortons", date: "2026-12-10", category: "FOOD" }, { id: "3" }]);

  await post("/sync");
  expect(sent.at(-1)?.body.cursor).toBeUndefined();
  await post("/commit", { itemId: "i1", cursor: "full" });
  await post("/sync");
  expect(sent.at(-1)?.body.cursor).toBe("full");
});

it("restarts a sync that changed while paging", async () => {
  await connect();
  replies["/transactions/sync"] = [page({ added: [tx("1")], has_more: true }), { error_code: "TRANSACTIONS_SYNC_MUTATION_DURING_PAGINATION" }, page({ added: [tx("1")] })];
  expect((await post("/sync")).body.banks[0].transactions).toHaveLength(1);
});

it("flags an expired bank sign-in without failing the sync, and clears it after a new one", async () => {
  await connect();
  replies["/transactions/sync"] = [{ error_code: "ITEM_LOGIN_REQUIRED", error_message: "login" }];
  expect((await post("/sync")).body.banks).toEqual([{ id: "i1", institution: "BMO", error: "login" }]);
  const flag = async () => (await (await realFetch(`${base}/status`)).json()).banks[0].needsLogin;
  expect(await flag()).toBe(true);
  await post("/link", { itemId: "i1" });
  expect(sent.at(-1)?.body).toMatchObject({ access_token: "access-secret" });
  expect(sent.at(-1)?.body.products).toBeUndefined();
  await post("/link/finish", { linkToken: "lt", itemId: "i1" });
  expect(await flag()).toBe(false);
});

it("revokes access on disconnect, and keeps the bank when Plaid cannot be reached", async () => {
  await connect();
  replies["/item/remove"] = [{ error_code: "INTERNAL_SERVER_ERROR" }, {}];
  expect((await post("/disconnect", { itemId: "i1" })).status).toBe(502);
  expect((await post("/disconnect", { itemId: "i1" })).body).toEqual({ ok: true, revoked: true });
  expect((await (await realFetch(`${base}/status`)).json()).banks).toEqual([]);
});

it.runIf(process.platform === "win32")("round-trips a token through Windows encryption", async () => {
  const sealed = await windowsCipher.encrypt("access-production-123");
  expect(sealed).not.toContain("access");
  expect(await windowsCipher.decrypt(sealed)).toBe("access-production-123");
}, 30_000);
