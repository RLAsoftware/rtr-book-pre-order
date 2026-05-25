import { NextResponse } from "next/server";
import { fetchCatalog } from "@/lib/stripe/catalog";

// Diagnostic endpoint — always re-fetch from Stripe so `curl /api/catalog`
// reflects current Dashboard state.
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const catalog = await fetchCatalog();

    if (catalog.tiers.length === 0) {
      return NextResponse.json(
        {
          error: "catalog_unavailable",
          message:
            "The checkout catalog is temporarily unavailable. Please try again.",
        },
        { status: 503 },
      );
    }

    return NextResponse.json(catalog, {
      headers: {
        "Cache-Control": "public, max-age=60, stale-while-revalidate=300",
      },
    });
  } catch (error) {
    console.error("[/api/catalog] fetchCatalog failed:", error);
    return NextResponse.json(
      {
        error: "catalog_unavailable",
        message:
          "The checkout catalog is temporarily unavailable. Please try again.",
      },
      { status: 503 },
    );
  }
}
