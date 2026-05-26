// Empty shim for Next.js `server-only` package in vitest. The real package
// throws at build time when imported into a client component bundle; in unit
// tests we only run server-side code, so a no-op export is correct.
export {};
