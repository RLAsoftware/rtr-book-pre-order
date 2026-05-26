"use client";

import { useEffect, useState } from "react";
import { Elements, useElements, useStripe } from "@stripe/react-stripe-js";
import { loadStripe } from "@stripe/stripe-js";
import type { Catalog } from "@/lib/stripe/catalog";
import {
  emptyContact,
  emptyShipping,
  type Contact,
  type CreateSessionResponse,
  type Shipping,
} from "@/lib/types";
import { TierSelector } from "./TierSelector";
import { ContactSection } from "./ContactSection";
import { ShippingSection } from "./ShippingSection";
import { PaymentSection } from "./PaymentSection";
import { OrderSummary } from "./OrderSummary";
import { Divider } from "./Divider";
import { AddonSelector } from "./AddonSelector";

// Singleton — Stripe.js handle.
const stripePromise = loadStripe(
  process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY as string,
);

function isCreateSessionResponse(value: unknown): value is CreateSessionResponse {
  return (
    typeof value === "object" &&
    value !== null &&
    "clientSecret" in value &&
    typeof (value as { clientSecret: unknown }).clientSecret === "string"
  );
}

/**
 * Pull a human-readable message out of whatever shape the server returned.
 * Covers: { message }, { details: [{ path, message }, ...] } (zod), and
 * unknown shapes.
 */
function extractErrorMessage(value: unknown): string {
  const fallback = "Something went wrong creating your order. Please try again.";
  if (typeof value !== "object" || value === null) return fallback;
  const obj = value as Record<string, unknown>;

  if (typeof obj.message === "string" && obj.message.length > 0) {
    return obj.message;
  }

  if (Array.isArray(obj.details) && obj.details.length > 0) {
    const issues = obj.details
      .slice(0, 3)
      .map((issue) => {
        if (typeof issue !== "object" || issue === null) return null;
        const i = issue as { path?: unknown; message?: unknown };
        const path =
          Array.isArray(i.path) && i.path.length > 0
            ? i.path.join(".")
            : "input";
        const msg = typeof i.message === "string" ? i.message : "is invalid";
        return `${path}: ${msg}`;
      })
      .filter((s): s is string => Boolean(s));
    if (issues.length > 0) {
      return `Please fix the following: ${issues.join("; ")}`;
    }
  }

  if (typeof obj.error === "string") {
    return `Server error (${obj.error}). Please try again.`;
  }

  return fallback;
}

export function CheckoutForm({
  catalog,
  initialTierPriceId,
}: {
  catalog: Catalog;
  initialTierPriceId: string;
}) {
  const [tierPriceId, setTierPriceId] = useState(initialTierPriceId);
  // Default-select the first add-on per build owner request (soft opt-in
  // upsell). Buyers can switch to "No add-on" to opt out. Falls back to
  // null when the addon catalog is empty.
  const [addonPriceId, setAddonPriceId] = useState<string | null>(
    catalog.addons[0]?.priceId ?? null,
  );
  const [contact, setContact] = useState<Contact>(emptyContact);
  const [shipping, setShipping] = useState<Shipping>(emptyShipping);

  const selectedTier = catalog.tiers.find((t) => t.priceId === tierPriceId);
  const selectedAddon = addonPriceId
    ? (catalog.addons.find((a) => a.priceId === addonPriceId) ?? null)
    : null;
  // Safe because /checkout page asserts tiers.length > 0 before rendering.
  const totalCents =
    (selectedTier?.unitAmountCents ?? 0) +
    (selectedAddon?.unitAmountCents ?? 0);
  const currency = selectedTier?.currency ?? "usd";

  return (
    <Elements
      stripe={stripePromise}
      options={{
        mode: "payment",
        amount: totalCents,
        currency,
        // Brand-aligned appearance — subtle, matches our utility palette.
        appearance: {
          theme: "stripe",
          variables: {
            colorPrimary: "#E57048",
            colorBackground: "#ffffff",
            colorText: "#000000",
            fontFamily:
              "Inter, ui-sans-serif, system-ui, -apple-system, sans-serif",
            borderRadius: "6px",
          },
        },
      }}
    >
      <FormBody
        catalog={catalog}
        tierPriceId={tierPriceId}
        setTierPriceId={setTierPriceId}
        addonPriceId={addonPriceId}
        setAddonPriceId={setAddonPriceId}
        contact={contact}
        setContact={setContact}
        shipping={shipping}
        setShipping={setShipping}
        totalCents={totalCents}
        currency={currency}
      />
    </Elements>
  );
}

function FormBody({
  catalog,
  tierPriceId,
  setTierPriceId,
  addonPriceId,
  setAddonPriceId,
  contact,
  setContact,
  shipping,
  setShipping,
  totalCents,
  currency,
}: {
  catalog: Catalog;
  tierPriceId: string;
  setTierPriceId: (id: string) => void;
  addonPriceId: string | null;
  setAddonPriceId: (id: string | null) => void;
  contact: Contact;
  setContact: (c: Contact) => void;
  shipping: Shipping;
  setShipping: (s: Shipping) => void;
  totalCents: number;
  currency: string;
}) {
  const stripe = useStripe();
  const elements = useElements();
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Keep the Payment Element's displayed amount in sync with our state.
  useEffect(() => {
    if (elements) {
      elements.update({ amount: totalCents });
    }
  }, [elements, totalCents]);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!stripe || !elements || submitting) return;
    setErrorMessage(null);
    setSubmitting(true);

    try {
      // 1. Client-side validation of the Payment Element (and the rest of
      //    the form via HTML required attributes — the browser triggers
      //    those before this handler runs when wired via a real <form>;
      //    for the V1 POC we rely on the Payment Element's own validation
      //    plus server-side zod on the create-session request body).
      const { error: submitErr } = await elements.submit();
      if (submitErr) {
        setErrorMessage(
          submitErr.message ?? "Please check your payment details.",
        );
        return;
      }

      // 2. Server creates the PaymentIntent from validated Price IDs.
      const res = await fetch("/api/checkout-session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tierPriceId,
          addonPriceId,
          contact,
          shipping,
        }),
      });
      const data: unknown = await res.json();
      if (!res.ok || !isCreateSessionResponse(data)) {
        setErrorMessage(extractErrorMessage(data));
        return;
      }

      // 3. Confirm with Stripe.
      //
      // `redirect: 'if_required'` keeps the client_secret out of the
      // browser URL in the common case (card payment, no 3DS). Stripe
      // only redirects when it absolutely must (3DS auth, some wallets).
      // When it doesn't redirect, `paymentIntent` is returned to us and
      // we navigate ourselves with just the PI id — no secret in URL.
      const session: CreateSessionResponse = data;
      const { error: confirmErr, paymentIntent } = await stripe.confirmPayment({
        elements,
        clientSecret: session.clientSecret,
        confirmParams: {
          return_url: `${window.location.origin}/return`,
        },
        redirect: "if_required",
      });
      if (confirmErr) {
        setErrorMessage(confirmErr.message ?? "Payment failed.");
        return;
      }
      if (paymentIntent) {
        // succeeded or processing — both render on /return.
        window.location.href = `/return?payment_intent=${paymentIntent.id}`;
      }
      // If neither set, Stripe is mid-redirect — browser is leaving.
    } catch (err) {
      console.error("[CheckoutForm] handleSubmit unexpected error:", err);
      setErrorMessage("Unexpected error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    // Native <form> wrapper enables HTML5 validation: required, pattern,
    // type=email all block submission and focus the first invalid field
    // before our handler runs.
    <form
      onSubmit={handleSubmit}
      className="grid grid-cols-1 gap-10 lg:grid-cols-[1fr_440px]"
    >
      {/* LEFT COLUMN — form sections */}
      <section className="space-y-6">
        <ContactSection contact={contact} onChange={setContact} />
        <ShippingSection shipping={shipping} onChange={setShipping} />
        <PaymentSection />
      </section>

      {/* RIGHT COLUMN — order summary */}
      <aside className="space-y-6 rounded-lg bg-white p-6 ring-1 ring-black/5 lg:sticky lg:top-6 lg:self-start">
        <TierSelector
          tiers={catalog.tiers}
          selectedPriceId={tierPriceId}
          onChange={setTierPriceId}
        />
        {catalog.addons.length > 0 ? (
          <>
            <Divider />
            <AddonSelector
              addons={catalog.addons}
              selectedPriceId={addonPriceId}
              onChange={setAddonPriceId}
            />
          </>
        ) : null}
        <OrderSummary
          totalCents={totalCents}
          currency={currency}
          submitting={submitting}
          errorMessage={errorMessage}
        />
      </aside>
    </form>
  );
}
