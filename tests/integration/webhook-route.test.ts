import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Stripe from "stripe";
import { POST } from "@/app/api/stripe/webhook/route";
import { env } from "@/lib/env";

const stripeForSigning = new Stripe(env.STRIPE_SECRET_KEY);

function buildPaymentIntentEvent(overrides: {
  tier?: string;
  addon?: string;
  paymentIntentId?: string;
  eventId?: string;
}): string {
  const event = {
    id: overrides.eventId ?? "evt_test_integration",
    object: "event",
    type: "payment_intent.succeeded",
    api_version: "2024-06-20",
    created: 1_700_000_000,
    data: {
      object: {
        id: overrides.paymentIntentId ?? "pi_integration_test",
        object: "payment_intent",
        created: 1_700_000_000,
        amount: 12345,
        currency: "usd",
        receipt_email: "buyer@example.com",
        shipping: {
          name: "Buyer Name",
          phone: "+15551234567",
          address: {
            line1: "1 Test St",
            line2: null,
            city: "Austin",
            state: "TX",
            postal_code: "78701",
            country: "US",
          },
        },
        metadata: {
          tier_sku: overrides.tier ?? "RTR-HC-25",
          addon_sku: overrides.addon ?? "none",
          buyer_first_name: "Buyer",
          buyer_last_name: "Name",
          contact_email: "buyer@example.com",
        },
      },
    },
  };
  return JSON.stringify(event);
}

function signedRequest(body: string): Request {
  const signature = stripeForSigning.webhooks.generateTestHeaderString({
    payload: body,
    secret: env.STRIPE_WEBHOOK_SECRET,
  });
  return new Request("http://localhost:3000/api/stripe/webhook", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "stripe-signature": signature,
    },
    body,
  });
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

describe("POST /api/stripe/webhook — signature verification", () => {
  it("returns 400 when stripe-signature header is missing", async () => {
    const body = buildPaymentIntentEvent({});
    const req = new Request("http://localhost:3000/api/stripe/webhook", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body,
    });
    const res = await POST(req);
    expect(res.status).toBe(400);
  });

  it("returns 400 when stripe-signature is forged", async () => {
    const body = buildPaymentIntentEvent({});
    const req = new Request("http://localhost:3000/api/stripe/webhook", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "stripe-signature": "t=1,v1=forged",
      },
      body,
    });
    const res = await POST(req);
    expect(res.status).toBe(400);
  });
});

describe("POST /api/stripe/webhook — happy path", () => {
  let fetchCalls: FetchCall[];

  beforeEach(() => {
    const installed = installFetchSpy(({ url }) => {
      if (url.includes("?duplicate_option=Email")) {
        return { status: 200, body: { id: 123 } };
      }
      if (url.includes("/tags")) {
        return { status: 200, body: {} };
      }
      return { status: 500, body: { error: "unexpected" } };
    });
    fetchCalls = installed.calls;
  });

  afterEach(() => vi.restoreAllMocks());

  it("returns 200 with contactId and calls upsert + tier-tag (no add-on)", async () => {
    const res = await POST(signedRequest(buildPaymentIntentEvent({})));
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json).toEqual({ ok: true, contactId: 123 });
    expect(fetchCalls).toHaveLength(2);
  });

  it("calls upsert + tier tag + add-on tag when add-on is set", async () => {
    const res = await POST(
      signedRequest(buildPaymentIntentEvent({ addon: "RTR-ADDON-VIP101" })),
    );
    expect(res.status).toBe(200);
    expect(fetchCalls).toHaveLength(3);
    expect(fetchCalls[2].body).toEqual({ tagIds: [2003] });
  });
});

describe("POST /api/stripe/webhook — Keap failure", () => {
  afterEach(() => vi.restoreAllMocks());

  it("returns 5xx when upsert fails (lets Stripe retry)", async () => {
    installFetchSpy(({ url }) => {
      if (url.includes("?duplicate_option=Email")) {
        return { status: 503, body: { error: "keap down" } };
      }
      return { status: 500, body: {} };
    });
    const res = await POST(signedRequest(buildPaymentIntentEvent({})));
    expect(res.status).toBe(500);
    const json = await res.json();
    expect(json.ok).toBe(false);
    expect(typeof json.error).toBe("string");
  });

  it("returns 502 on non-transient (4xx) Keap failure", async () => {
    installFetchSpy(({ url }) => {
      if (url.includes("?duplicate_option=Email")) {
        return { status: 200, body: { id: 1 } };
      }
      if (url.includes("/tags")) {
        return { status: 400, body: { error: "bad tag" } };
      }
      return { status: 500, body: {} };
    });
    const res = await POST(signedRequest(buildPaymentIntentEvent({})));
    expect(res.status).toBe(502);
  });
});

describe("POST /api/stripe/webhook — other event types", () => {
  afterEach(() => vi.restoreAllMocks());

  it("ignores non-payment_intent.succeeded events with 200", async () => {
    const body = JSON.stringify({
      id: "evt_other",
      object: "event",
      type: "charge.succeeded",
      api_version: "2024-06-20",
      created: 1_700_000_000,
      data: { object: { id: "ch_xyz" } },
    });
    const res = await POST(signedRequest(body));
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.ignored).toBe("charge.succeeded");
  });
});

describe("POST /api/stripe/webhook — idempotency-by-Keap-semantics", () => {
  afterEach(() => vi.restoreAllMocks());

  it("re-delivers cause Keap to be called again (we don't dedupe in-app)", async () => {
    const { calls } = installFetchSpy(({ url }) => {
      if (url.includes("?duplicate_option=Email")) {
        return { status: 200, body: { id: 99 } };
      }
      if (url.includes("/tags")) {
        return { status: 200, body: {} };
      }
      return { status: 500, body: {} };
    });

    const body = buildPaymentIntentEvent({ paymentIntentId: "pi_dup_test" });
    const res1 = await POST(signedRequest(body));
    const res2 = await POST(signedRequest(body));

    expect(res1.status).toBe(200);
    expect(res2.status).toBe(200);
    // Both deliveries hit Keap. Keap's own duplicate_option=Email + idempotent
    // apply-tag semantics make this safe — see contracts/keap-rest.md.
    expect(calls).toHaveLength(4);
  });
});
