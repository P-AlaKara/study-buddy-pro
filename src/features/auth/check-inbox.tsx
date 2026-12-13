// "Check your inbox" panel shown after sign-up, after signing in to an
// unverified account, and after asking for a password reset. Offers a resend
// with a short client-side cooldown (the server enforces the real limits).
import { useEffect, useState } from "react";
import { MailCheck } from "lucide-react";

import { logProblem } from "@/lib/log-problem";
import { userMessage } from "@/lib/errors/classify";
import { AuthHeading, AuthStatusIcon, FormError, SubmitButton } from "./auth-layout";

const COOLDOWN_SECONDS = 60;

export function CheckInbox({
  title,
  email,
  children,
  onResend,
  resendLabel = "Send the email again",
  footer,
}: {
  title: string;
  email: string;
  /** Explanation under the heading; the email address is shown separately. */
  children: React.ReactNode;
  onResend: () => Promise<unknown>;
  resendLabel?: string;
  footer?: React.ReactNode;
}) {
  const [cooldown, setCooldown] = useState(COOLDOWN_SECONDS);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [resent, setResent] = useState(false);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => setCooldown((s) => s - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  async function resend() {
    setBusy(true);
    setError("");
    try {
      await onResend();
      setResent(true);
      setCooldown(COOLDOWN_SECONDS);
    } catch (err) {
      logProblem("Auth: resend email", err);
      setError(userMessage(err, "We couldn't send the email. Please try again."));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <AuthStatusIcon>
        <MailCheck className="size-7" />
      </AuthStatusIcon>
      <AuthHeading title={title}>{children}</AuthHeading>
      <p className="mt-4 rounded-2xl bg-muted px-4 py-3 text-sm font-extrabold text-foreground [overflow-wrap:anywhere]">
        {email}
      </p>
      <p className="mt-4 text-xs font-semibold text-muted-foreground">
        Can't find it? Check your spam or promotions folder. It can take a minute or two to arrive.
      </p>

      <div className="mt-6 space-y-3">
        <FormError message={error} />
        {resent && !error && (
          <p className="text-sm font-bold text-emerald-700" role="status">
            Sent. Check your inbox again.
          </p>
        )}
        <SubmitButton
          type="button"
          variant="quiet"
          busy={busy}
          disabled={cooldown > 0}
          onClick={() => void resend()}
        >
          {cooldown > 0 ? `${resendLabel} in ${cooldown}s` : resendLabel}
        </SubmitButton>
      </div>

      {footer && (
        <div className="mt-6 text-center text-sm font-semibold text-muted-foreground">{footer}</div>
      )}
    </div>
  );
}
