import { describe, expect, it } from "vitest";
import type Stripe from "stripe";
import {
  EventParseError,
  eventToSyncIntent,
} from "@/lib/webhook/stripe-event-handler";

function makeEvent(overrides: {
  type?: string;
  paymentIntent?: Record<string, unknown>;
  metadataOverrides?: Record<string, string | undefined>;
  shippingOverrides?: Record<string, unknown>;
}): Stripe.Event {
  const baseMetadata: Record<string, string> = {
    tier_sku: "RTR-HC-25",
    addon_sku: "none",
    buyer_first_name: "Jane",
    buyer_last_name: "Doe",
    contact_email: "JANE@example.com",
  };
  for (const [k, v] of Object.entries(overrides.metadataOverrides ?? {})) {
    if (v === undefined) delete baseMetadata[k];
    else baseMetadata[k] = v;
  }

  const baseShipping = {
    phone: "+15551234567",
    address: {
      line1: "1 Test St",
      line2: null,
      city: "Austin",
      state: "TX",
      postal_code: "78701",
      country: "US",
    },
    ...(overrides.shippingOverrides ?? {}),
  };

  return {
    id: "evt_test_123",
    type: overrides.type ?? "payment_intent.succeeded",
    object: "event",
    data: {
      object: {
        id: "pi_test_abc",
        created: 1_700_000_000,
        amount: 9900,
        currency: "usd",
        receipt_email: "jane@example.com",
        shipping: baseShipping,
        metadata: baseMetadata,
        ...(overrides.paymentIntent ?? {}),
      },
    },
  } as unknown as Stripe.Event;
}

describe("eventToSyncIntent — happy path", () => {
  it("parses a well-formed payment_intent.succeeded event", () => {
    const intent = eventToSyncIntent(makeEvent({}));
    expect(intent.paymentIntentId).toBe("pi_test_abc");
    expect(intent.stripeEventId).toBe("evt_test_123");
    expect(intent.tierSku).toBe("RTR-HC-25");
    expect(intent.addonSku).toBeNull();
    expect(intent.amountTotalCents).toBe(9900);
    expect(intent.currency).toBe("usd");
    expect(intent.purchasedAt.getTime()).toBe(1_700_000_000 * 1000);
  });

  it("lowercases the buyer email", () => {
    const intent = eventToSyncIntent(makeEvent({}));
    expect(intent.buyer.email).toBe("jane@example.com");
  });

  it('translates addon_sku "none" to null', () => {
    const intent = eventToSyncIntent(
      makeEvent({ metadataOverrides: { addon_sku: "none" } }),
    );
    expect(intent.addonSku).toBeNull();
  });

  it("recognises a real add-on SKU", () => {
    const intent = eventToSyncIntent(
      makeEvent({ metadataOverrides: { addon_sku: "RTR-ADDON-MASTERMIND" } }),
    );
    expect(intent.addonSku).toBe("RTR-ADDON-MASTERMIND");
  });

  it("translates unknown add-on SKU to null (defensive)", () => {
    const intent = eventToSyncIntent(
      makeEvent({ metadataOverrides: { addon_sku: "RTR-NOT-A-THING" } }),
    );
    expect(intent.addonSku).toBeNull();
  });
});

describe("eventToSyncIntent — validation failures", () => {
  it("throws on unsupported event type", () => {
    expect(() => eventToSyncIntent(makeEvent({ type: "charge.succeeded" }))).toThrow(
      EventParseError,
    );
  });

  it("throws on missing tier_sku", () => {
    expect(() =>
      eventToSyncIntent(
        makeEvent({ metadataOverrides: { tier_sku: undefined } }),
      ),
    ).toThrow(EventParseError);
  });

  it("throws on unknown tier_sku", () => {
    expect(() =>
      eventToSyncIntent(
        makeEvent({ metadataOverrides: { tier_sku: "RTR-MYSTERY" } }),
      ),
    ).toThrow(EventParseError);
  });

  it("throws on missing buyer_first_name", () => {
    expect(() =>
      eventToSyncIntent(
        makeEvent({ metadataOverrides: { buyer_first_name: "" } }),
      ),
    ).toThrow(EventParseError);
  });

  it("throws on missing shipping address", () => {
    expect(() =>
      eventToSyncIntent(
        makeEvent({
          shippingOverrides: {
            address: {
              line1: "",
              line2: null,
              city: "Austin",
              state: "TX",
              postal_code: "78701",
              country: "US",
            },
          },
        }),
      ),
    ).toThrow(EventParseError);
  });
});
