"use client";

import type { Addon } from "@/lib/stripe/catalog";
import { formatPrice } from "@/lib/selection";

/**
 * Single-select radio group for an optional add-on, with an explicit
 * "No add-on" opt-out row. Hides itself entirely when the addon catalog
 * is empty (per spec FR-014).
 *
 * The CheckoutForm decides the default selection (currently first addon).
 */
export function AddonSelector({
  addons,
  selectedPriceId,
  onChange,
}: {
  addons: Addon[];
  selectedPriceId: string | null;
  onChange: (priceId: string | null) => void;
}) {
  if (addons.length === 0) return null;

  return (
    <fieldset className="space-y-2">
      <legend className="text-lg font-semibold">Add an optional upgrade</legend>
      <p className="mb-2 text-sm text-off-black">
        Choose one upgrade, or continue with books only.
      </p>
      <div className="space-y-2">
        <Row
          name="No add-on"
          selected={selectedPriceId === null}
          onSelect={() => onChange(null)}
        />
        {addons.map((addon) => (
          <Row
            key={addon.priceId}
            name={addon.name}
            description={addon.description}
            price={formatPrice(addon.unitAmountCents, addon.currency)}
            selected={selectedPriceId === addon.priceId}
            onSelect={() => onChange(addon.priceId)}
          />
        ))}
      </div>
    </fieldset>
  );
}

function Row({
  name,
  description,
  price,
  selected,
  onSelect,
}: {
  name: string;
  description?: string | null;
  price?: string;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <label
      className={`flex cursor-pointer items-start gap-3 rounded-md border p-4 transition-colors ${
        selected
          ? "border-orange bg-orange/5 ring-1 ring-orange"
          : "border-black/10 hover:border-black/30"
      }`}
    >
      <input
        type="radio"
        name="addon"
        checked={selected}
        onChange={onSelect}
        className="mt-1 accent-orange"
      />
      <span className="flex flex-1 items-start justify-between gap-4">
        <span className="flex flex-col">
          <span className="font-medium">{name}</span>
          {description ? (
            <span className="mt-1 text-sm text-off-black">{description}</span>
          ) : null}
        </span>
        <span
          className={`whitespace-nowrap ${
            price ? "font-semibold" : "text-off-black"
          }`}
        >
          {price ?? "—"}
        </span>
      </span>
    </label>
  );
}
