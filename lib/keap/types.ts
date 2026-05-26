// Type definitions for the slice of the Keap Classic REST API we consume.
// See specs/002-keap-crm-integration/contracts/keap-rest.md.

export interface KeapUpsertContactRequest {
  email_addresses: Array<{ email: string; field: "EMAIL1" }>;
  given_name: string;
  family_name: string;
  phone_numbers?: Array<{ field: "PHONE1"; number: string }>;
  addresses?: Array<{
    field: "SHIPPING";
    line1: string;
    line2?: string;
    locality: string;
    region: string;
    postal_code: string;
    country_code: string;
  }>;
}

export interface KeapUpsertContactResponse {
  id: number;
  // Other fields exist on the wire but we don't depend on them.
}

export interface KeapApplyTagRequest {
  tagIds: number[];
}

// Categorises errors from a Keap call into retry-vs-bail buckets. See R-06.
export type KeapErrorClass = "transient" | "non-transient";

export class KeapApiError extends Error {
  constructor(
    public readonly statusCode: number | null,
    public readonly classification: KeapErrorClass,
    message: string,
    public readonly retryAfterSeconds: number | null = null,
  ) {
    super(message);
    this.name = "KeapApiError";
  }
}
