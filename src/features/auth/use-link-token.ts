import { useEffect, useState } from "react";

import { tokenFromHash } from "./auth-links";

/**
 * The token from an emailed link (`/reset-password#token=…`), read once on the
 * client and then wiped from the address bar, so it doesn't linger in
 * history, get copied along with the URL, or reach error reports.
 *
 * `undefined` while not yet read (server render, first paint), then the token
 * or null when the link has none or a malformed one.
 */
export function useLinkToken(): string | null | undefined {
  const [token, setToken] = useState<string | null | undefined>(undefined);

  useEffect(() => {
    const found = tokenFromHash(window.location.hash);
    if (window.location.hash) {
      const { pathname, search } = window.location;
      // Keep the router's history state; only the fragment goes.
      window.history.replaceState(window.history.state, "", `${pathname}${search}`);
    }
    setToken(found);
  }, []);

  return token;
}
