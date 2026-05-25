"use client";

import type { Shipping } from "@/lib/types";
import { US_STATES } from "@/lib/us-states";

const inputClass =
  "block w-full rounded-md border border-black/10 bg-white px-3 py-2 text-sm focus:border-orange focus:outline-none focus:ring-1 focus:ring-orange user-invalid:border-red-500 user-invalid:ring-1 user-invalid:ring-red-500";

const labelTextClass =
  "mb-1.5 block text-xs font-semibold uppercase tracking-wide text-off-black";

function RequiredMark() {
  return (
    <span aria-hidden="true" className="ml-0.5 text-red-600">
      *
    </span>
  );
}

export function ShippingSection({
  shipping,
  onChange,
}: {
  shipping: Shipping;
  onChange: (next: Shipping) => void;
}) {
  return (
    <div className="rounded-lg bg-white p-6 ring-1 ring-black/5">
      <h2 className="text-lg font-semibold">Shipping Address</h2>
      <p className="mt-1 text-sm text-off-black">
        Where should we send your books? (US only for now.)
      </p>
      <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
        <label className="block md:col-span-2">
          <span className={labelTextClass}>
            Street Address<RequiredMark />
          </span>
          <input
            type="text"
            className={inputClass}
            autoComplete="address-line1"
            required
            value={shipping.streetAddress}
            onChange={(e) =>
              onChange({ ...shipping, streetAddress: e.target.value })
            }
          />
        </label>

        <label className="block">
          <span className={labelTextClass}>
            City<RequiredMark />
          </span>
          <input
            type="text"
            className={inputClass}
            autoComplete="address-level2"
            required
            value={shipping.city}
            onChange={(e) => onChange({ ...shipping, city: e.target.value })}
          />
        </label>

        <label className="block">
          <span className={labelTextClass}>
            State<RequiredMark />
          </span>
          <select
            className={inputClass}
            autoComplete="address-level1"
            required
            value={shipping.state}
            onChange={(e) => onChange({ ...shipping, state: e.target.value })}
          >
            <option value="" disabled>
              Select state
            </option>
            {US_STATES.map((s) => (
              <option key={s.code} value={s.code}>
                {s.name}
              </option>
            ))}
          </select>
        </label>

        <label className="block">
          <span className={labelTextClass}>
            ZIP Code<RequiredMark />
          </span>
          <input
            type="text"
            inputMode="numeric"
            className={inputClass}
            placeholder="78701"
            autoComplete="postal-code"
            // 5-digit or 5+4 ZIP
            pattern="^\d{5}(-\d{4})?$"
            title="Enter a US ZIP code, e.g. 78701 or 78701-1234"
            required
            value={shipping.zip}
            onChange={(e) => {
              // Block letters; allow digits + hyphen for ZIP+4.
              const filtered = e.target.value.replace(/[^\d\-]/g, "");
              onChange({ ...shipping, zip: filtered });
            }}
          />
        </label>

        <label className="block md:col-span-2">
          <span className={labelTextClass}>Country</span>
          <select
            className={`${inputClass} cursor-not-allowed bg-off-white-light`}
            disabled
            value={shipping.country}
          >
            <option value="US">United States</option>
          </select>
        </label>
      </div>
    </div>
  );
}
