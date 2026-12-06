// Turns a crash inside the 3D viewer (render error, or its lazy chunk failing
// to load after a deploy) into the viewer's own "3D view unavailable" notice.
import { toAppError } from "@/lib/errors/classify";

export function viewerCrash(error: unknown): { kind: "webgl" | "context"; message: string } {
  const appError = toAppError(error);
  if (appError.code === "app_updated" || appError.code === "network") {
    return { kind: "webgl", message: appError.message };
  }
  return {
    kind: "webgl",
    message: "The 3D viewer stopped unexpectedly. Reload the page to try again.",
  };
}
