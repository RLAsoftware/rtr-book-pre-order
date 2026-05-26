import "server-only";
import { stripe } from "@/lib/stripe/server";
import { fetchCatalog, type Addon } from "@/lib/stripe/catalog";
import type { CreateSessionRequest, CreateSessionResponse } from "@/lib/types";

// Split a single-field full name into (given, family) for downstream systems
// that require them separately (Keap REST `given_name`/`family_name`). Last
// whitespace-separated token is treated as family name; everything before it
// is given name. Single-token names (e.g. "Cher") yield empty family name.
function splitFullName(full: string): { firstName: string; lastName: string } {
  const trimmed = full.trim().replace(/\s+/g, " ");
  if (!trimmed) return { firstName: "", lastName: "" };
  const parts = trimmed.split(" ");
  if (parts.length === 1) return { firstName: parts[0], lastName: "" };
  return {
    firstName: parts.slice(0, -1).join(" "),
    lastName: parts[parts.length - 1],
  };
}

/**
 * Thrown when a client-supplied Price ID is not found in the current
 * Stripe catalog. Triggers a 422 from the route handler.
 */
export class UnknownPriceError extends Error {
  constructor(public priceId: string) {
    super(`Unknown Price ID: ${priceId}`);
    this.name = "UnknownPriceError";
  }
}

/**
 * Validate the buyer's selection against the live Stripe catalog, compute
 * the total server-side (client never supplies amounts), and create a
 * PaymentIntent. Returns the client_secret for the Payment Element to
 * confirm with.
 *
 * Internally a `Stripe.PaymentIntent` — see specs/.../research.md R-01
 * for why we use PaymentIntent rather than Checkout Sessions.
 */
export async function createPaymentIntent(
  input: CreateSessionRequest,
): Promise<CreateSessionResponse> {
  const catalog = await fetchCatalog();

  const tier = catalog.tiers.find((t) => t.priceId === input.tierPriceId);
  if (!tier) throw new UnknownPriceError(input.tierPriceId);

  let addon: Addon | null = null;
  if (input.addonPriceId) {
    const found = catalog.addons.find((a) => a.priceId === input.addonPriceId);
    if (!found) throw new UnknownPriceError(input.addonPriceId);
    addon = found;
  }

  const totalCents = tier.unitAmountCents + (addon?.unitAmountCents ?? 0);
  const { firstName, lastName } = splitFullName(input.contact.fullName);

  // Find-or-create a Stripe Customer by email so the Dashboard's Customer
  // column populates and repeat buyers don't create duplicate Customer
  // records. We don't update existing Customers from V1 to keep this
  // idempotent; V2 (Keap sync) can revisit.
  const shippingForStripe = {
    name: input.contact.fullName,
    phone: input.contact.phone,
    address: {
      line1: input.shipping.streetAddress,
      city: input.shipping.city,
      state: input.shipping.state,
      postal_code: input.shipping.zip,
      country: input.shipping.country,
    },
  };

  const existingCustomers = await stripe.customers.list({
    email: input.contact.email,
    limit: 1,
  });
  const customer =
    existingCustomers.data[0] ??
    (await stripe.customers.create({
      email: input.contact.email,
      name: input.contact.fullName,
      phone: input.contact.phone,
      shipping: shippingForStripe,
      metadata: { source: "rtr-checkout-v1" },
    }));

  const pi = await stripe.paymentIntents.create({
    amount: totalCents,
    currency: tier.currency,
    customer: customer.id,
    automatic_payment_methods: { enabled: true },
    receipt_email: input.contact.email,
    shipping: shippingForStripe,
    metadata: {
      contact_full_name: input.contact.fullName,
      buyer_first_name: firstName,
      buyer_last_name: lastName,
      contact_email: input.contact.email,
      contact_phone: input.contact.phone,
      tier_sku: tier.sku,
      tier_price_id: tier.priceId,
      addon_sku: addon?.sku ?? "none",
      addon_name: addon?.name ?? "none",
      addon_price_id: addon?.priceId ?? "none",
      subtotal_cents: String(totalCents),
      source: "rtr-checkout-v1",
    },
  });

  if (!pi.client_secret) {
    throw new Error("Stripe did not return a client_secret");
  }

  return {
    clientSecret: pi.client_secret,
    paymentIntentId: pi.id,
  };
}
