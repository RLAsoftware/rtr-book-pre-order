import Link from "next/link";

export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 p-12 text-center">
      <h1 className="text-3xl font-bold">Return to Real — Pre-Order</h1>
      <p className="max-w-md text-off-black">
        This is a placeholder for the marketing landing page. The sales
        page itself lives in WordPress; this app hosts the checkout flow.
      </p>
      <Link
        href="/checkout"
        className="rounded-full bg-orange px-6 py-3 font-medium text-white hover:opacity-90"
      >
        Go to checkout
      </Link>
    </main>
  );
}
