// fetch() wrapper for every server-function call made from the browser
// (wired in through createStart({ serverFns: { fetch } })).
//
// TanStack Start turns a failed, non-serialised response into
// `new Error(await response.text())` (an HTML 413/504 page from the host
// becomes the error message) and even returns a non-OK JSON body as if it were
// data. This wrapper converts transport failures into AppErrors first:
//   - fetch() rejects            → "network" (or "aborted")
//   - non-OK, not serialised     → code from the HTTP status
// Responses that carry a serialised server-function error are passed through:
// the server already made those safe.

import { AppError, codeForStatus } from "./app-error";
import { isAbortError } from "./classify";

const SERIALIZED_HEADER = "x-tss-serialized";
const RAW_HEADER = "x-tss-raw";

type FetchFn = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

export function createSafeServerFetch(baseFetch?: FetchFn): FetchFn {
  return async (input, init) => {
    const doFetch = baseFetch ?? (globalThis.fetch as FetchFn);
    let response: Response;
    try {
      response = await doFetch(input, init);
    } catch (error) {
      if (isAbortError(error)) throw new AppError(undefined, "aborted", { cause: error });
      throw new AppError(undefined, "network", { cause: error });
    }

    if (response.ok || isRedirectStatus(response.status)) return response;
    if (response.headers.get(SERIALIZED_HEADER)) return response;
    if (response.headers.get(RAW_HEADER) === "true") return response;

    const code = codeForStatus(response.status);
    // A 500 from the host that never reached our handler is "unavailable"
    // (retryable) rather than an application bug.
    const resolved = code === "unknown" && response.status >= 500 ? "unavailable" : code;
    throw new AppError(undefined, resolved, { status: response.status });
  };
}

function isRedirectStatus(status: number): boolean {
  return status >= 300 && status < 400;
}
