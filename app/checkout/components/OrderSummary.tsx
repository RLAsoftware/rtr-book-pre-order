"use client";

import { formatPrice } from "@/lib/selection";

export function OrderSummary({
  totalCents,
  currency,
  submitting,
  errorMessage,
}: {
  totalCents: number;
  currency: string;
  submitting: boolean;
  errorMessage: string | null;
}) {
  return (
    <div className="space-y-4">
      <div className="space-y-2 border-t border-black/10 pt-4 text-sm">
        <Row label="Subtotal" value={formatPrice(totalCents, currency)} />
        <Row label="Tax" value="$0.00" />
        <Row
          label="Total"
          value={formatPrice(totalCents, currency)}
          strong
        />
      </div>

      {errorMessage ? (
        <div
          role="alert"
          className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-800"
        >
          {errorMessage}
        </div>
      ) : null}

      <button
        type="submit"
        disabled={submitting}
        className={`w-full rounded-md px-4 py-3 font-medium text-white transition-colors ${
          submitting
            ? "cursor-not-allowed bg-orange/60"
            : "bg-orange hover:opacity-90"
        }`}
      >
        {submitting
          ? "Processing…"
          : `Pay ${formatPrice(totalCents, currency)}`}
      </button>
    </div>
  );
}

function Row({
  label,
  value,
  strong = false,
}: {
  label: string;
  value: string;
  strong?: boolean;
}) {
  return (
    <div
      className={`flex items-baseline justify-between ${
        strong ? "text-base font-semibold" : ""
      }`}
    >
      <span>{label}</span>
      <span>{value}</span>
    </div>
  );
}
