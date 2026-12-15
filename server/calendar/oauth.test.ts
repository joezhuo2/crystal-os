import { beforeEach, describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ accounts: {} as Record<string, string | Error>, granted: "new" }));

vi.mock("google-auth-library", () => ({
  OAuth2Client: class {
    token = "";
    setCredentials(c: { refresh_token: string }) {
      this.token = c.refresh_token;
    }
    generateAuthUrl({ state }: { state: string }) {
      return `https://google/?state=${state}`;
    }
    async getToken() {
      return { tokens: { refresh_token: h.granted } };
    }
  },
}));
vi.mock("./events", () => ({
  getPrimaryCalendarId: async (client: { token: string }) => {
    const account = h.accounts[client.token];
    if (account instanceof Error) throw account;
    return account;
  },
}));

const { createCalendarAuth } = await import("./oauth");

const auth = (refreshToken: string, extraRefreshTokens = "") => createCalendarAuth({ clientId: "id", clientSecret: "secret", refreshToken, extraRefreshTokens });
const signIn = async (a: ReturnType<typeof auth>) => a.exchangeCode("code", new URL(a.buildConsentUrl()).searchParams.get("state"));

beforeEach(() => {
  h.accounts = { new: "me@x.com", old: "me@x.com", dead: new Error("invalid_grant"), other: "work@x.com", flaky: new Error("ETIMEDOUT") };
});

describe("calendar sign-in", () => {
  it("drops expired tokens and the old token of the same account", async () => {
    const a = auth("dead", "old,other,flaky");
    await signIn(a);
    expect(await a.getStatus()).toMatchObject({ connected: true, accounts: ["work@x.com", "me@x.com"] });
    h.accounts.flaky = "late@x.com";
    expect((await a.getSources()).map((s) => s.account)).toEqual(["work@x.com", "late@x.com", "me@x.com"]);
  });

  it("stays connected when a live account is offline beside an expired one", async () => {
    expect(await auth("dead", "flaky").getStatus()).toMatchObject({ connected: true, error: "ETIMEDOUT" });
    expect(await auth("dead").getStatus()).toMatchObject({ connected: false });
  });
});
