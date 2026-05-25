"use client";

import type { Contact } from "@/lib/types";

// Tailwind class shared with ShippingSection. Includes `:user-invalid` styling
// so fields the user has interacted with light up red when invalid (without
// painting every blank field red on first paint).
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

export function ContactSection({
  contact,
  onChange,
}: {
  contact: Contact;
  onChange: (next: Contact) => void;
}) {
  return (
    <div className="rounded-lg bg-white p-6 ring-1 ring-black/5">
      <h2 className="text-lg font-semibold">Contact Information</h2>
      <p className="mt-1 text-sm text-off-black">
        We&apos;ll send your receipt and order updates here.
      </p>
      <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
        <label className="block md:col-span-2">
          <span className={labelTextClass}>
            Full Name<RequiredMark />
          </span>
          <input
            type="text"
            className={inputClass}
            autoComplete="name"
            required
            value={contact.fullName}
            onChange={(e) =>
              onChange({ ...contact, fullName: e.target.value })
            }
          />
        </label>

        <label className="block">
          <span className={labelTextClass}>
            Email<RequiredMark />
          </span>
          <input
            type="email"
            className={inputClass}
            autoComplete="email"
            required
            value={contact.email}
            onChange={(e) => onChange({ ...contact, email: e.target.value })}
          />
        </label>

        <label className="block">
          <span className={labelTextClass}>
            Phone<RequiredMark />
          </span>
          <input
            type="tel"
            inputMode="tel"
            className={inputClass}
            placeholder="(555) 123-4567"
            autoComplete="tel"
            // Accepts US formats: (555) 123-4567, 555-123-4567, 5551234567, +1 555 123 4567
            pattern="^(\+?1[\s.\-]?)?\(?\d{3}\)?[\s.\-]?\d{3}[\s.\-]?\d{4}$"
            title="Enter a US phone number, e.g. (555) 123-4567"
            required
            value={contact.phone}
            onChange={(e) => {
              // Block letters entirely; allow only digits and common phone
              // separators while typing. Server enforces the final pattern.
              const filtered = e.target.value.replace(/[^\d\s.()+\-]/g, "");
              onChange({ ...contact, phone: filtered });
            }}
          />
        </label>
      </div>
    </div>
  );
}
