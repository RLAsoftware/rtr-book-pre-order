import { fetchCatalog } from "@/lib/stripe/catalog";
import { parseTierFromUrl } from "@/lib/selection";
import { CheckoutForm } from "./components/CheckoutForm";

// Render per request so price/SKU edits in the Stripe Dashboard show up
// immediately (no redeploy needed) and avoid a build-time Stripe call.
export const dynamic = "force-dynamic";

type SearchParams = Promise<{ tier?: string | string[] }>;

export default async function CheckoutPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const catalog = await fetchCatalog();

  if (catalog.tiers.length === 0) {
    return (
      <main className="mx-auto flex max-w-2xl flex-1 flex-col items-center justify-center p-12 text-center">
        <h1 className="font-display text-3xl font-bold">
          Checkout temporarily unavailable
        </h1>
        <p className="mt-4 max-w-md text-off-black">
          We can&apos;t load the product catalog right now. Please try again
          in a moment, or contact support if this keeps happening.
        </p>
      </main>
    );
  }

  const { tier } = await searchParams;
  const initialTier = parseTierFromUrl(tier, catalog.tiers);

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 p-6 md:p-12">
      <h1 className="font-display mb-8 text-4xl font-bold">Checkout</h1>
      <CheckoutForm
        catalog={catalog}
        initialTierPriceId={initialTier.priceId}
      />
    </main>
  );
}
