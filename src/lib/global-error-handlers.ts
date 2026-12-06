// Browser-wide safety net, installed once from the root component.
//
//  - Unhandled promise rejections and uncaught errors (typically an async
//    event handler without a catch) are logged and turned into a friendly,
//    de-duplicated toast instead of failing silently or printing raw text.
//  - Going offline shows a persistent notice; coming back clears it.
//
// Errors React renders through an error boundary never reach these handlers.
import { isAbortError } from "./errors/classify";
import { handleError, notify } from "./notify";

const OFFLINE_TOAST_ID = "connectivity";

/** Noise that is not a failure the user can act on. */
function isIgnorable(reason: unknown, filename?: string): boolean {
  if (isAbortError(reason)) return true;
  if (filename && /^(chrome|moz|safari)(-web)?-extension:/.test(filename)) return true;
  const name = reason instanceof Error ? reason.name : "";
  const message =
    reason instanceof Error ? reason.message : typeof reason === "string" ? reason : "";
  // Autoplay refusals (media.play()) and benign layout notifications.
  if (name === "NotAllowedError" && /play/i.test(message)) return true;
  if (/ResizeObserver loop/i.test(message)) return true;
  // Cross-origin script errors carry no information at all.
  if (message === "Script error." || message === "Script error") return true;
  return false;
}

export function installGlobalErrorHandlers(): () => void {
  if (typeof window === "undefined") return () => {};

  const onRejection = (event: PromiseRejectionEvent) => {
    if (isIgnorable(event.reason)) {
      event.preventDefault();
      return;
    }
    // Reported below; stop the browser printing a second, raw copy.
    event.preventDefault();
    handleError(event.reason, { scope: "Unhandled promise rejection" });
  };

  const onError = (event: ErrorEvent) => {
    const error: unknown = event.error ?? event.message;
    if (isIgnorable(error, event.filename)) return;
    handleError(error, {
      scope: "Uncaught error",
      context: { source: event.filename ? event.filename.split("?")[0] : undefined },
    });
  };

  const onOffline = () => {
    notify.warning("You're offline. Some features won't work until you reconnect.", {
      id: OFFLINE_TOAST_ID,
      duration: Infinity,
    });
  };
  const onOnline = () => {
    notify.success("You're back online.", { id: OFFLINE_TOAST_ID, duration: 3000 });
  };

  window.addEventListener("unhandledrejection", onRejection);
  window.addEventListener("error", onError);
  window.addEventListener("offline", onOffline);
  window.addEventListener("online", onOnline);
  if (navigator.onLine === false) onOffline();

  return () => {
    window.removeEventListener("unhandledrejection", onRejection);
    window.removeEventListener("error", onError);
    window.removeEventListener("offline", onOffline);
    window.removeEventListener("online", onOnline);
  };
}
