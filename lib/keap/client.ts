import "server-only";
import { env } from "@/lib/env";
import {
  KeapApiError,
  type KeapApplyTagRequest,
  type KeapErrorClass,
  type KeapUpsertContactRequest,
  type KeapUpsertContactResponse,
} from "@/lib/keap/types";

function classifyStatus(status: number): KeapErrorClass {
  if (status === 429) return "transient";
  if (status >= 500 && status <= 599) return "transient";
  return "non-transient";
}

function parseRetryAfter(headers: Headers): number | null {
  const raw = headers.get("retry-after");
  if (!raw) return null;
  const seconds = Number(raw);
  if (!Number.isFinite(seconds) || seconds < 0) return null;
  return seconds;
}

async function keapFetch(
  path: string,
  init: { method: "GET" | "POST"; body?: unknown },
): Promise<unknown> {
  const url = `${env.KEAP_BASE_URL.replace(/\/$/, "")}${path}`;
  let res: Response;
  try {
    res = await fetch(url, {
      method: init.method,
      headers: {
        Authorization: `Bearer ${env.KEAP_SERVICE_ACCOUNT_KEY}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
    });
  } catch (networkErr) {
    throw new KeapApiError(
      null,
      "transient",
      `Keap network error: ${(networkErr as Error).message}`,
    );
  }

  if (!res.ok) {
    const klass = classifyStatus(res.status);
    const retryAfter = klass === "transient" ? parseRetryAfter(res.headers) : null;
    let bodyText = "";
    try {
      bodyText = await res.text();
    } catch {
      // ignore body read failures
    }
    throw new KeapApiError(
      res.status,
      klass,
      `Keap ${init.method} ${path} returned ${res.status}: ${bodyText.slice(0, 500)}`,
      retryAfter,
    );
  }

  // Some endpoints return 200 with empty body — handle defensively.
  const text = await res.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch (parseErr) {
    throw new KeapApiError(
      res.status,
      "non-transient",
      `Keap ${path} returned unparseable JSON: ${(parseErr as Error).message}`,
    );
  }
}

export async function upsertContactByEmail(
  body: KeapUpsertContactRequest,
): Promise<KeapUpsertContactResponse> {
  const result = (await keapFetch("/crm/rest/v1/contacts?duplicate_option=Email", {
    method: "POST",
    body,
  })) as KeapUpsertContactResponse | null;
  if (!result || typeof result.id !== "number") {
    throw new KeapApiError(
      null,
      "non-transient",
      "Keap upsert response missing numeric `id`",
    );
  }
  return result;
}

export async function applyTagToContact(
  contactId: number,
  tagId: number,
): Promise<void> {
  const body: KeapApplyTagRequest = { tagIds: [tagId] };
  await keapFetch(`/crm/rest/v1/contacts/${contactId}/tags`, {
    method: "POST",
    body,
  });
}
