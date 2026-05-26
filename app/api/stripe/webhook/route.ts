import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { env } from "@/lib/env";
import { stripe } from "@/lib/stripe/server";
import {
  EventParseError,
  eventToSyncIntent,
} from "@/lib/webhook/stripe-event-handler";
import { runSync } from "@/lib/keap/sync";
import { KeapApiError } from "@/lib/keap/types";
import {
  hashAddress,
  maskPhone,
  redactErrorForLog,
} from "@/lib/observability/redact";

export const runtime = "nodejs";

export async function POST(req: Request): Promise<Response> {
  const signature = req.headers.get("stripe-signature");
  const rawBody = await req.text();

  if (!signature) {
    return NextResponse.json(
      { error: "Missing stripe-signature header" },
      { status: 400 },
    );
  }

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(
      rawBody,
      signature,
      env.STRIPE_WEBHOOK_SECRET,
    );
  } catch (err) {
    console.error("[stripe-webhook] signature verification failed", {
      err: redactErrorForLog(err),
    });
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 });
  }

  if (event.type !== "payment_intent.succeeded") {
    return NextResponse.json({ ignored: event.type }, { status: 200 });
  }

  let intent;
  try {
    intent = eventToSyncIntent(event);
  } catch (err) {
    if (err instanceof EventParseError) {
      console.error("[stripe-webhook] payload validation failed", {
        stripeEventId: err.stripeEventId,
        err: redactErrorForLog(err),
      });
      // 200 — code-side mismatch, Stripe retries won't help.
      return NextResponse.json({ ok: false, reason: "payload" }, { status: 200 });
    }
    throw err;
  }

  // Log breadcrumb (PII-safe) before calling Keap.
  console.log("[stripe-webhook] sync starting", {
    stripeEventId: intent.stripeEventId,
    paymentIntentId: intent.paymentIntentId,
    buyerEmail: intent.buyer.email,
    buyerPhone: maskPhone(intent.buyer.phone),
    addrHash: hashAddress([
      intent.shipping.line1,
      intent.shipping.line2,
      intent.shipping.city,
      intent.shipping.state,
      intent.shipping.postalCode,
      intent.shipping.country,
    ]),
    tierSku: intent.tierSku,
    addonSku: intent.addonSku,
    amountTotalCents: intent.amountTotalCents,
  });

  try {
    const result = await runSync(intent);
    console.log("[stripe-webhook] sync success", {
      stripeEventId: intent.stripeEventId,
      paymentIntentId: intent.paymentIntentId,
      buyerEmail: intent.buyer.email,
      contactId: result.contactId,
      tierTagApplied: result.tierTagApplied,
      addonTagApplied: result.addonTagApplied,
    });
    return NextResponse.json(
      { ok: true, contactId: result.contactId },
      { status: 200 },
    );
  } catch (err) {
    const isKeapError = err instanceof KeapApiError;
    const status = isKeapError && err.classification === "non-transient" ? 502 : 500;
    console.error("[stripe-webhook] keap sync failed — returning 5xx so Stripe retries", {
      stripeEventId: intent.stripeEventId,
      paymentIntentId: intent.paymentIntentId,
      buyerEmail: intent.buyer.email,
      tierSku: intent.tierSku,
      addonSku: intent.addonSku,
      err: redactErrorForLog(err),
    });
    return NextResponse.json(
      {
        ok: false,
        error: isKeapError ? err.message : "Internal error during Keap sync",
      },
      { status },
    );
  }
}
