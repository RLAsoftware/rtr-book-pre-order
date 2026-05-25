import { NextResponse } from "next/server";
import { z } from "zod";
import {
  createPaymentIntent,
  UnknownPriceError,
} from "@/lib/stripe/payment-intent";
import { US_STATE_CODES, US_ZIP_REGEX } from "@/lib/us-states";

// Always evaluate per-request — never cache a PaymentIntent.
export const dynamic = "force-dynamic";

// Accepts US phone formats. Examples that pass:
//   (555) 123-4567, 555-123-4567, 555.123.4567, 5551234567,
//   +1 555 123 4567, 1 555-123-4567.
// Rejects: anything with letters, anything fewer than 10 digits.
const US_PHONE_REGEX =
  /^(\+?1[\s.\-]?)?\(?\d{3}\)?[\s.\-]?\d{3}[\s.\-]?\d{4}$/;

const requestSchema = z.object({
  tierPriceId: z.string().startsWith("price_"),
  addonPriceId: z.string().startsWith("price_").nullable(),
  contact: z.object({
    // `.trim()` first so whitespace-only inputs (e.g. "   ") fail the
    // length check rather than sneaking through.
    fullName: z.string().trim().min(1, "Full name is required").max(200),
    email: z.string().trim().email("Enter a valid email address"),
    phone: z
      .string()
      .trim()
      .min(10, "Phone number is too short")
      .max(40)
      .regex(US_PHONE_REGEX, "Enter a US phone number, e.g. (555) 123-4567"),
  }),
  shipping: z.object({
    streetAddress: z
      .string()
      .trim()
      .min(1, "Street address is required")
      .max(200),
    city: z.string().trim().min(1, "City is required").max(100),
    state: z
      .string()
      .trim()
      .refine((v) => US_STATE_CODES.includes(v), {
        message: "Select a valid US state",
      }),
    zip: z
      .string()
      .trim()
      .regex(US_ZIP_REGEX, "Enter a valid US ZIP code (e.g. 78701)"),
    country: z.literal("US"),
  }),
});

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: "invalid_request", message: "Body must be JSON" },
      { status: 400 },
    );
  }

  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "invalid_request",
        details: parsed.error.issues.map((i) => ({
          path: i.path,
          message: i.message,
        })),
      },
      { status: 400 },
    );
  }

  try {
    const result = await createPaymentIntent(parsed.data);
    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    if (err instanceof UnknownPriceError) {
      return NextResponse.json(
        {
          error: "unknown_price",
          message:
            "The selected product is no longer available. Please refresh and try again.",
        },
        { status: 422 },
      );
    }
    console.error("[/api/checkout-session] PaymentIntent creation failed:", err);
    return NextResponse.json({ error: "internal_error" }, { status: 500 });
  }
}
