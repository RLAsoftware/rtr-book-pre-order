"use client";

import type { Tier } from "@/lib/stripe/catalog";
import { formatPrice } from "@/lib/selection";

export function TierSelector({
  tiers,
  selectedPriceId,
  onChange,
}: {
  tiers: Tier[];
  selectedPriceId: string;
  onChange: (priceId: string) => void;
}) {
  return (
    <fieldset className="space-y-2">
      <legend className="text-lg font-semibold">Choose your bundle</legend>
      <div className="space-y-2">
        {tiers.map((tier) => {
          const selected = tier.priceId === selectedPriceId;
          return (
            <label
              key={tier.priceId}
              className={`flex cursor-pointer items-start gap-3 rounded-md border p-4 transition-colors ${
                selected
                  ? "border-orange bg-orange/5 ring-1 ring-orange"
                  : "border-black/10 hover:border-black/30"
              }`}
            >
              <input
                type="radio"
                name="tier"
                value={tier.priceId}
                checked={selected}
                onChange={() => onChange(tier.priceId)}
                className="mt-1 accent-orange"
              />
              <span className="flex flex-1 items-start justify-between gap-4">
                <span className="flex flex-col">
                  <span className="font-medium">{tier.name}</span>
                  {tier.description ? (
                    <span className="mt-1 text-sm text-off-black">
                      {tier.description}
                    </span>
                  ) : null}
                </span>
                <span className="whitespace-nowrap font-semibold">
                  {formatPrice(tier.unitAmountCents, tier.currency)}
                </span>
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
