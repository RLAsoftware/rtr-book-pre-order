import "server-only";
import { applyTagToContact, upsertContactByEmail } from "@/lib/keap/client";
import { addonTagId, tierTagId } from "@/lib/keap/tags";
import type { SyncIntent } from "@/lib/webhook/stripe-event-handler";
import type { KeapUpsertContactRequest } from "@/lib/keap/types";
import { stateCodeToName } from "@/lib/us-states";

export interface SyncResult {
  contactId: number;
  tierTagApplied: boolean;
  addonTagApplied: boolean;
}

export async function runSync(intent: SyncIntent): Promise<SyncResult> {
  const upsertBody: KeapUpsertContactRequest = {
    email_addresses: [{ email: intent.buyer.email, field: "EMAIL1" }],
    given_name: intent.buyer.firstName,
    family_name: intent.buyer.lastName,
    addresses: [
      {
        field: "SHIPPING",
        line1: intent.shipping.line1,
        ...(intent.shipping.line2 ? { line2: intent.shipping.line2 } : {}),
        locality: intent.shipping.city,
        region: stateCodeToName(intent.shipping.state),
        postal_code: intent.shipping.postalCode,
        country_code: intent.shipping.country === "US" ? "USA" : intent.shipping.country,
      },
    ],
    ...(intent.buyer.phone
      ? { phone_numbers: [{ field: "PHONE1", number: intent.buyer.phone }] }
      : {}),
  };

  const contact = await upsertContactByEmail(upsertBody);
  await applyTagToContact(contact.id, tierTagId(intent.tierSku));

  let addonTagApplied = false;
  const addonId = addonTagId(intent.addonSku);
  if (addonId !== null) {
    await applyTagToContact(contact.id, addonId);
    addonTagApplied = true;
  }

  return {
    contactId: contact.id,
    tierTagApplied: true,
    addonTagApplied,
  };
}
