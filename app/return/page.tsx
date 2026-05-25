import Link from "next/link";
import type Stripe from "stripe";
import { stripe } from "@/lib/stripe/server";
import { formatPrice } from "@/lib/selection";
import { CleanUrl } from "./components/CleanUrl";

// Always re-fetch the PaymentIntent — never cache a per-buyer confirmation.
export const dynamic = "force-dynamic";

type SearchParams = Promise<{
  payment_intent?: string;
  redirect_status?: string;
}>;

export default async function ReturnPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const { payment_intent, redirect_status } = await searchParams;

  if (!payment_intent) {
    return (
      <Failure
        title="We couldn't find your order"
        message="No payment reference was provided in the return URL. If you completed a purchase, please check your email for a Stripe receipt."
      />
    );
  }

  let pi: Stripe.PaymentIntent;
  try {
    pi = await stripe.paymentIntents.retrieve(payment_intent, {
      expand: ["latest_charge"],
    });
  } catch (err) {
    console.error("[/return] failed to retrieve PaymentIntent:", err);
    return (
      <Failure
        title="We couldn't load your order"
        message={`Reference: ${payment_intent}. Please check your email for the Stripe receipt, or contact support with this reference.`}
      />
    );
  }

  if (pi.status === "succeeded") {
    return <Success pi={pi} />;
  }

  return (
    <Failure
      title="Payment not completed"
      message={`Reference: ${pi.id}. Status: ${pi.status}${
        redirect_status ? ` (redirect: ${redirect_status})` : ""
      }. No charge was made if status is "requires_payment_method" or "canceled".`}
    />
  );
}

function Success({ pi }: { pi: Stripe.PaymentIntent }) {
  const tierSku = pi.metadata?.tier_sku ?? "(unknown tier)";
  const addonName = pi.metadata?.addon_name;
  const hasAddon = addonName && addonName !== "none";

  return (
    <main className="mx-auto flex max-w-2xl flex-1 flex-col items-center justify-center gap-6 p-12 text-center">
      <CleanUrl />
      <div className="text-5xl">✓</div>
      <h1 className="font-display text-3xl font-bold">
        Thanks for your pre-order!
      </h1>
      <p className="text-off-black">
        A receipt is on its way to <strong>{pi.receipt_email}</strong>.
      </p>

      <div className="w-full max-w-md rounded-lg bg-white p-6 text-left ring-1 ring-black/5">
        <dl className="space-y-2 text-sm">
          <Row label="Order reference" value={pi.id} mono />
          <Row label="Tier" value={tierSku} />
          {hasAddon ? <Row label="Add-on" value={addonName} /> : null}
          <Row
            label="Total charged"
            value={formatPrice(pi.amount, pi.currency)}
            strong
          />
        </dl>
      </div>

      <p className="max-w-md text-sm text-off-black">
        Your books will ship after the launch date. We&apos;ll send tracking
        details by email when they go out.
      </p>

      <Link href="/" className="text-sm underline">
        Return home
      </Link>
    </main>
  );
}

function Failure({ title, message }: { title: string; message: string }) {
  return (
    <main className="mx-auto flex max-w-2xl flex-1 flex-col items-center justify-center gap-6 p-12 text-center">
      <CleanUrl />
      <h1 className="font-display text-3xl font-bold">{title}</h1>
      <p className="max-w-md text-off-black">{message}</p>
      <Link href="/checkout" className="text-sm underline">
        Try again
      </Link>
    </main>
  );
}

function Row({
  label,
  value,
  strong = false,
  mono = false,
}: {
  label: string;
  value: string;
  strong?: boolean;
  mono?: boolean;
}) {
  return (
    <div
      className={`flex items-baseline justify-between gap-4 ${
        strong ? "border-t border-black/10 pt-2 text-base font-semibold" : ""
      }`}
    >
      <dt className="text-off-black">{label}</dt>
      <dd className={mono ? "font-mono text-xs" : ""}>{value}</dd>
    </div>
  );
}
