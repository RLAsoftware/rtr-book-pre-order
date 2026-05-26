import { createHash } from "node:crypto";

export function maskPhone(phone: string | null | undefined): string {
  if (!phone) return "(none)";
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 4) return "***";
  return `***${digits.slice(-4)}`;
}

export function hashAddress(parts: Array<string | null | undefined>): string {
  const normalised = parts
    .map((p) => (p ?? "").trim().toLowerCase())
    .filter(Boolean)
    .join("|");
  if (!normalised) return "(none)";
  return createHash("sha256").update(normalised).digest("hex").slice(0, 12);
}

// Strip PII-bearing fields from an arbitrary error before logging. Keeps the
// message, stack, and any "code"/"statusCode"/"name" properties; redacts
// anything else that might carry buyer data.
export function redactErrorForLog(err: unknown): {
  name: string;
  message: string;
  statusCode?: number | null;
  stack?: string;
} {
  if (err instanceof Error) {
    const out: ReturnType<typeof redactErrorForLog> = {
      name: err.name,
      message: err.message,
      stack: err.stack,
    };
    if ("statusCode" in err && typeof err.statusCode === "number") {
      out.statusCode = err.statusCode;
    }
    return out;
  }
  return { name: "UnknownError", message: String(err) };
}
