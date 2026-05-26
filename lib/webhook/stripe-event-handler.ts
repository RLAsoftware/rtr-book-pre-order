import { z } from "zod";
import type Stripe from "stripe";
import {
  ADDON_SKUS,
  TIER_SKUS,
  type AddonSku,
  type TierSku,
} from "@/lib/keap/tags";

export class EventParseError extends Error {
  constructor(message: string, public readonly stripeEventId: string | null) {
    super(message);
    this.name = "EventParseError";
  }
}

export interface SyncIntent {
  paymentIntentId: string;
  stripeEventId: string;
  buyer: {
    email: string;
    firstName: string;
    lastName: string;
    phone: string | null;
  };
  shipping: {
    line1: string;
    line2: string | null;
    city: string;
    state: string;
    postalCode: string;
    country: string;
  };
  tierSku: TierSku;
  addonSku: AddonSku | null;
  amountTotalCents: number;
  currency: string;
  purchasedAt: Date;
}

const paymentIntentSchema = z.object({
  id: z.string().startsWith("pi_"),
  created: z.number().int(),
  amount: z.number().int().nonnegative(),
  currency: z.string().min(1),
  receipt_email: z.string().email().nullable().optional(),
  shipping: z.object({
    phone: z.string().nullable().optional(),
    address: z.object({
      line1: z.string().min(1),
      line2: z.string().nullable().optional(),
      city: z.string().min(1),
      state: z.string().min(1),
      postal_code: z.string().min(1),
      country: z.string().min(1),
    }),
  }),
  metadata: z.object({
    tier_sku: z.enum(TIER_SKUS),
    addon_sku: z.string(),
    buyer_first_name: z.string().min(1),
    buyer_last_name: z.string(),
    contact_email: z.string().email(),
  }),
});

export function eventToSyncIntent(event: Stripe.Event): SyncIntent {
  if (event.type !== "payment_intent.succeeded") {
    throw new EventParseError(
      `Unsupported event type: ${event.type}`,
      event.id,
    );
  }

  const result = paymentIntentSchema.safeParse(event.data.object);
  if (!result.success) {
    const summary = result.error.issues
      .map((i) => `${i.path.join(".")}: ${i.message}`)
      .join("; ");
    throw new EventParseError(
      `PaymentIntent payload validation failed: ${summary}`,
      event.id,
    );
  }

  const pi = result.data;
  const rawAddonSku = pi.metadata.addon_sku.trim();
  const addonSku: AddonSku | null =
    rawAddonSku === "none" || rawAddonSku === ""
      ? null
      : (ADDON_SKUS as readonly string[]).includes(rawAddonSku)
        ? (rawAddonSku as AddonSku)
        : null;

  return {
    paymentIntentId: pi.id,
    stripeEventId: event.id,
    buyer: {
      email: pi.metadata.contact_email.toLowerCase(),
      firstName: pi.metadata.buyer_first_name,
      lastName: pi.metadata.buyer_last_name,
      phone: pi.shipping.phone ?? null,
    },
    shipping: {
      line1: pi.shipping.address.line1,
      line2: pi.shipping.address.line2 ?? null,
      city: pi.shipping.address.city,
      state: pi.shipping.address.state,
      postalCode: pi.shipping.address.postal_code,
      country: pi.shipping.address.country,
    },
    tierSku: pi.metadata.tier_sku,
    addonSku,
    amountTotalCents: pi.amount,
    currency: pi.currency,
    purchasedAt: new Date(pi.created * 1000),
  };
}
