/**
 * Like setInterval, but skips ticks while the page is hidden (background tab,
 * minimised window, locked phone), so a forgotten tab stops polling the server.
 * By default it also runs once as soon as the page is visible again, so the
 * data is fresh without waiting for the next tick. Returns a stop function.
 */
export function startVisibleInterval(
  callback: () => void,
  ms: number,
  { catchUpOnVisible = true }: { catchUpOnVisible?: boolean } = {},
): () => void {
  const isVisible = () => document.visibilityState === "visible";
  const timer = window.setInterval(() => {
    if (isVisible()) callback();
  }, ms);
  const onVisibilityChange = () => {
    if (isVisible()) callback();
  };
  if (catchUpOnVisible) document.addEventListener("visibilitychange", onVisibilityChange);
  return () => {
    window.clearInterval(timer);
    if (catchUpOnVisible) document.removeEventListener("visibilitychange", onVisibilityChange);
  };
}
