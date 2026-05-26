import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { runSync } from "@/lib/keap/sync";
import type { SyncIntent } from "@/lib/webhook/stripe-event-handler";

function makeIntent(overrides: Partial<SyncIntent> = {}): SyncIntent {
  return {
    paymentIntentId: "pi_test",
    stripeEventId: "evt_test",
    buyer: {
      email: "jane@example.com",
      firstName: "Jane",
      lastName: "Doe",
      phone: "+15551234567",
    },
    shipping: {
      line1: "1 Test St",
      line2: null,
      city: "Austin",
      state: "TX",
      postalCode: "78701",
      country: "US",
    },
    tierSku: "RTR-HC-25",
    addonSku: null,
    amountTotalCents: 9900,
    currency: "usd",
    purchasedAt: new Date("2026-05-26T12:00:00Z"),
    ...overrides,
  };
}

interface FetchCall {
  url: string;
  method: string;
  body: unknown;
}

function installFetchSpy(
  responder: (call: FetchCall) => { status: number; body: unknown },
): { calls: FetchCall[] } {
  const calls: FetchCall[] = [];
  const spy = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === "string" ? input : input.toString();
    const method = init?.method ?? "GET";
    const body = init?.body ? JSON.parse(init.body as string) : undefined;
    const call = { url, method, body };
    calls.push(call);
    const { status, body: responseBody } = responder(call);
    return new Response(JSON.stringify(responseBody), {
      status,
      headers: { "content-type": "application/json" },
    });
  });
  globalThis.fetch = spy as unknown as typeof fetch;
  return { calls };
}

describe("runSync — happy path (tier only, no add-on)", () => {
  let fetchCalls: FetchCall[];

  beforeEach(() => {
    const installed = installFetchSpy(({ url }) => {
      if (url.includes("?duplicate_option=Email")) {
        return { status: 200, body: { id: 42 } };
      }
      if (url.includes("/tags")) {
        return { status: 200, body: {} };
      }
      return { status: 500, body: { error: "unexpected url" } };
    });
    fetchCalls = installed.calls;
  });

  afterEach(() => vi.restoreAllMocks());

  it("calls upsertContact then applyTag (tier) in order, then returns the contactId", async () => {
    const result = await runSync(makeIntent());

    expect(fetchCalls).toHaveLength(2);
    expect(fetchCalls[0].url).toMatch(/\/crm\/rest\/v1\/contacts\?duplicate_option=Email$/);
    expect(fetchCalls[0].method).toBe("POST");
    expect(fetchCalls[1].url).toMatch(/\/crm\/rest\/v1\/contacts\/42\/tags$/);
    expect(fetchCalls[1].method).toBe("POST");
    expect(fetchCalls[1].body).toEqual({ tagIds: [1003] });

    expect(result).toEqual({
      contactId: 42,
      tierTagApplied: true,
      addonTagApplied: false,
    });
  });

  it("sends Keap given_name / family_name from the intent", async () => {
    await runSync(makeIntent());
    expect(fetchCalls[0].body).toMatchObject({
      given_name: "Jane",
      family_name: "Doe",
      email_addresses: [{ email: "jane@example.com", field: "EMAIL1" }],
    });
  });
});

describe("runSync — with add-on", () => {
  let fetchCalls: FetchCall[];

  beforeEach(() => {
    const installed = installFetchSpy(({ url }) => {
      if (url.includes("?duplicate_option=Email")) {
        return { status: 200, body: { id: 7 } };
      }
      if (url.includes("/tags")) {
        return { status: 200, body: {} };
      }
      return { status: 500, body: { error: "unexpected url" } };
    });
    fetchCalls = installed.calls;
  });

  afterEach(() => vi.restoreAllMocks());

  it("applies tier tag then add-on tag in that order", async () => {
    const result = await runSync(makeIntent({ addonSku: "RTR-ADDON-MASTERMIND" }));

    expect(fetchCalls).toHaveLength(3);
    expect(fetchCalls[1].body).toEqual({ tagIds: [1003] }); // tier
    expect(fetchCalls[2].body).toEqual({ tagIds: [2002] }); // addon (Mastermind = 2002 from setup.ts)

    expect(result).toEqual({
      contactId: 7,
      tierTagApplied: true,
      addonTagApplied: true,
    });
  });
});

describe("runSync — error propagation", () => {
  afterEach(() => vi.restoreAllMocks());

  it("throws if upsertContact returns 5xx (transient)", async () => {
    installFetchSpy(({ url }) => {
      if (url.includes("?duplicate_option=Email")) {
        return { status: 503, body: { error: "service unavailable" } };
      }
      return { status: 500, body: {} };
    });
    await expect(runSync(makeIntent())).rejects.toThrow(/503/);
  });

  it("throws if tier-tag apply returns 4xx (non-transient)", async () => {
    installFetchSpy(({ url }) => {
      if (url.includes("?duplicate_option=Email")) {
        return { status: 200, body: { id: 1 } };
      }
      if (url.includes("/tags")) {
        return { status: 400, body: { error: "bad tag id" } };
      }
      return { status: 500, body: {} };
    });
    await expect(runSync(makeIntent())).rejects.toThrow(/400/);
  });

  it("omits phone block when buyer.phone is null", async () => {
    const { calls } = (() => {
      const installed = installFetchSpy(({ url }) => {
        if (url.includes("?duplicate_option=Email")) {
          return { status: 200, body: { id: 1 } };
        }
        if (url.includes("/tags")) {
          return { status: 200, body: {} };
        }
        return { status: 500, body: {} };
      });
      return installed;
    })();
    await runSync(makeIntent({ buyer: { ...makeIntent().buyer, phone: null } }));
    expect(calls[0].body).not.toHaveProperty("phone_numbers");
  });
});
