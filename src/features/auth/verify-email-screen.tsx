import { useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { BadgeCheck, LinkIcon, LoaderCircle, MailCheck } from "lucide-react";

import { isWireAppError } from "@/lib/errors/app-error";
import { userMessage } from "@/lib/errors/classify";
import { logProblem } from "@/lib/log-problem";
import { verifyEmail } from "./account-links.functions";
import { AuthHeading, AuthLayout, AuthStatusIcon, FormError, SubmitButton } from "./auth-layout";
import { useLinkToken } from "./use-link-token";

type Outcome =
  | { kind: "idle" }
  | { kind: "verified"; signedIn: boolean; email: string }
  | { kind: "invalid"; message: string };

const primaryLink =
  "clay-button flex h-12 w-full items-center justify-center rounded-full bg-primary px-5 text-sm font-black text-primary-foreground";

/**
 * The link only opens this page; confirming takes a click. Mail scanners
 * that open every link in an email therefore can't confirm an address on
 * their own.
 */
export function VerifyEmailScreen() {
  const token = useLinkToken();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [outcome, setOutcome] = useState<Outcome>({ kind: "idle" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function confirm() {
    if (!token) return;
    setBusy(true);
    setError("");
    try {
      const result = await verifyEmail({ data: { token } });
      if (result.signedIn) queryClient.clear();
      setOutcome({ kind: "verified", signedIn: result.signedIn, email: result.email });
    } catch (err) {
      logProblem("Auth: verify email", err);
      const message = userMessage(err, "We couldn't confirm your email. Please try again.");
      // A dead link won't come back to life by retrying; anything else might.
      if (isWireAppError(err) && err.code === "validation") {
        setOutcome({ kind: "invalid", message });
      } else {
        setError(message);
      }
    } finally {
      setBusy(false);
    }
  }

  if (token === undefined) {
    return (
      <AuthLayout>
        <div className="flex items-center justify-center gap-2 py-10 text-sm font-bold text-muted-foreground">
          <LoaderCircle className="size-4 animate-spin" />
          Opening your link…
        </div>
      </AuthLayout>
    );
  }

  if (token === null || outcome.kind === "invalid") {
    return (
      <AuthLayout>
        <AuthStatusIcon tone="pink">
          <LinkIcon className="size-7" />
        </AuthStatusIcon>
        <AuthHeading title="This link can't be used">
          <p>
            {outcome.kind === "invalid"
              ? outcome.message
              : "This link is incomplete. Open it again from your email, or copy the whole link into your browser."}{" "}
            If you've already confirmed your email, just sign in. If not, sign in and we'll send you
            a new link.
          </p>
        </AuthHeading>
        <Link to="/login" className={`mt-6 ${primaryLink}`}>
          Sign in
        </Link>
      </AuthLayout>
    );
  }

  if (outcome.kind === "verified") {
    return (
      <AuthLayout>
        <AuthStatusIcon tone="mint">
          <BadgeCheck className="size-7" />
        </AuthStatusIcon>
        <AuthHeading title="Email confirmed">
          {outcome.signedIn ? (
            <p>Your account is ready and you're signed in.</p>
          ) : (
            <p>
              <span className="font-extrabold text-foreground [overflow-wrap:anywhere]">
                {outcome.email}
              </span>{" "}
              is confirmed. Sign in with your password to continue.
            </p>
          )}
        </AuthHeading>
        {outcome.signedIn ? (
          <div className="mt-6">
            <SubmitButton type="button" onClick={() => void navigate({ to: "/" })}>
              Start studying
            </SubmitButton>
          </div>
        ) : (
          <Link to="/login" className={`mt-6 ${primaryLink}`}>
            Sign in
          </Link>
        )}
      </AuthLayout>
    );
  }

  return (
    <AuthLayout>
      <AuthStatusIcon>
        <MailCheck className="size-7" />
      </AuthStatusIcon>
      <AuthHeading title="Confirm your email">
        <p>One more step: confirm this address to finish setting up your Jua account.</p>
      </AuthHeading>
      <div className="mt-6 space-y-3">
        <FormError message={error} />
        <SubmitButton type="button" busy={busy} onClick={() => void confirm()}>
          Confirm email
        </SubmitButton>
      </div>
    </AuthLayout>
  );
}
