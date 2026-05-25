"use client";

import { PaymentElement } from "@stripe/react-stripe-js";

/**
 * Renders the Stripe Payment Element. The surrounding <Elements> provider
 * (mounted in CheckoutForm) supplies the publishable key, mode, currency,
 * and current amount. The Payment Element auto-surfaces card + Apple Pay
 * + Google Pay based on browser support and Stripe account configuration.
 */
export function PaymentSection() {
  return (
    <div className="rounded-lg bg-white p-6 ring-1 ring-black/5">
      <h2 className="text-lg font-semibold">Payment Method</h2>
      <p className="mt-1 text-sm text-off-black">
        Securely complete your purchase using card, Apple Pay, or Google Pay.
      </p>
      <div className="mt-4">
        <PaymentElement />
      </div>
    </div>
  );
}
