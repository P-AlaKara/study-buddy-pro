// Server-only: answer no sooner than a fixed time.
//
// Sign-up, "resend link" and "forgot password" must not reveal whether an
// email has an account. Their bodies already match; this stops the response
// time from differing too (creating an account and sending a link takes longer
// than finding one and sending a notice). Pick a floor above the slow path's
// usual duration. Failures are padded as well.

export async function withMinimumDuration<T>(
  minimumMs: number,
  work: () => Promise<T>,
): Promise<T> {
  const started = Date.now();
  try {
    return await work();
  } finally {
    const remaining = minimumMs - (Date.now() - started);
    if (remaining > 0) await new Promise((resolve) => setTimeout(resolve, remaining));
  }
}
