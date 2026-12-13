import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { KeyRound, Mail } from "lucide-react";

import { userMessage } from "@/lib/errors/classify";
import { logProblem } from "@/lib/log-problem";
import { requestPasswordReset } from "./account-links.functions";
import { RESET_LINK_TTL_MINUTES } from "./auth-links";
import {
  AuthHeading,
  AuthLayout,
  AuthStatusIcon,
  Field,
  FormError,
  SubmitButton,
} from "./auth-layout";
import { CheckInbox } from "./check-inbox";

export function ForgotPasswordScreen() {
  const [email, setEmail] = useState("");
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await requestPasswordReset({ data: { email } });
      setSentTo(email.trim());
    } catch (err) {
      logProblem("Auth: request password reset", err);
      setError(userMessage(err, "We couldn't send the reset email. Please try again."));
    } finally {
      setBusy(false);
    }
  }

  const backToSignIn = (
    <Link to="/login" className="font-black text-primary hover:underline">
      Back to sign in
    </Link>
  );

  if (sentTo) {
    return (
      <AuthLayout>
        <CheckInbox
          title="Check your inbox"
          email={sentTo}
          onResend={() => requestPasswordReset({ data: { email: sentTo } })}
          footer={
            <span className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2">
              <button
                type="button"
                onClick={() => setSentTo(null)}
                className="font-black text-primary hover:underline"
              >
                Use a different email
              </button>
              {backToSignIn}
            </span>
          }
        >
          <p>
            If there's a Jua account for the address below, we've sent it a link to choose a new
            password. The link works once and expires after {RESET_LINK_TTL_MINUTES} minutes.
          </p>
        </CheckInbox>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout>
      <AuthStatusIcon>
        <KeyRound className="size-7" />
      </AuthStatusIcon>
      <AuthHeading title="Forgot your password?">
        <p>Enter the email you signed up with and we'll send you a link to choose a new one.</p>
      </AuthHeading>

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <Field
          id="email"
          label="Email address"
          icon={<Mail className="size-4 text-muted-foreground" />}
        >
          <input
            id="email"
            type="email"
            required
            autoComplete="email"
            autoFocus
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="h-12 min-w-0 flex-1 bg-transparent text-sm font-bold outline-none"
            placeholder="you@university.edu"
          />
        </Field>
        <FormError message={error} />
        <SubmitButton busy={busy}>Send reset link</SubmitButton>
      </form>

      <p className="mt-6 text-center text-sm font-semibold text-muted-foreground">
        Remembered it?{" "}
        <Link to="/login" className="font-black text-primary hover:underline">
          Sign in
        </Link>
      </p>
    </AuthLayout>
  );
}
