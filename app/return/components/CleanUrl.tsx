"use client";

import { useEffect } from "react";

/**
 * Strip query parameters from the visible URL once we've used them.
 * The Stripe return flow appends `payment_intent`,
 * `payment_intent_client_secret`, and `redirect_status` to `/return`. We
 * only need them for the initial server render — keeping them in the
 * URL afterward leaks the client_secret into browser history, screen
 * shares, and Referer headers.
 *
 * `history.replaceState` rewrites the current history entry rather than
 * pushing a new one, so the back button still behaves naturally.
 */
export function CleanUrl() {
  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.location.search) {
      window.history.replaceState({}, "", window.location.pathname);
    }
  }, []);
  return null;
}
