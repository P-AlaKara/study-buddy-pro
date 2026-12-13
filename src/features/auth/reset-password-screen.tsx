import { useEffect, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { KeyRound, LinkIcon, LoaderCircle } from "lucide-react";

import { userMessage } from "@/lib/errors/classify";
import { logProblem } from "@/lib/log-problem";
import { notify } from "@/lib/notify";
import { checkPasswordResetLink, resetPassword } from "./account-links.functions";
import { PASSWORD_MIN_LENGTH } from "./auth-links";
import {
  AuthHeading,
  AuthLayout,
  AuthStatusIcon,
  FormError,
  NewPasswordField,
  SubmitButton,
} from "./auth-layout";
import { useLinkToken } from "./use-link-token";

type LinkState =
  { kind: "checking" } | { kind: "invalid"; message?: string } | { kind: "ready"; email: string };

export function ResetPasswordScreen() {
  const token = useLinkToken();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [link, setLink] = useState<LinkState>({ kind: "checking" });
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (token === undefined) return;
    if (token === null) {
      setLink({ kind: "invalid" });
      return;
    }
    let cancelled = false;
    checkPasswordResetLink({ data: { token } })
      .then((status) => {
        if (cancelled) return;
        setLink(status.valid ? { kind: "ready", email: status.email } : { kind: "invalid" });
      })
      .catch((err) => {
        if (cancelled) return;
        logProblem("Auth: check reset link", err);
        setLink({
          kind: "invalid",
          message: userMessage(err, "We couldn't check this link. Please try again."),
        });
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!token || link.kind !== "ready") return;
    setError("");
    if (password.length < PASSWORD_MIN_LENGTH) {
      setError(`Use at least ${PASSWORD_MIN_LENGTH} characters.`);
      return;
    }
    if (password !== confirm) {
      setError("The two passwords don't match.");
      return;
    }
    setBusy(true);
    try {
      const result = await resetPassword({ data: { token, password } });
      queryClient.clear();
      if (result.user) {
        notify.success("Password updated. You're signed in.", {
          description: "Every other device has been signed out.",
        });
        await navigate({ to: "/" });
      } else {
        notify.success("Password updated. Sign in with your new password.");
        await navigate({ to: "/login" });
      }
    } catch (err) {
      logProblem("Auth: reset password", err);
      setError(userMessage(err, "We couldn't update your password. Please try again."));
    } finally {
      setBusy(false);
    }
  }

  if (link.kind === "checking") {
    return (
      <AuthLayout>
        <div className="flex items-center justify-center gap-2 py-10 text-sm font-bold text-muted-foreground">
          <LoaderCircle className="size-4 animate-spin" />
          Checking your link…
        </div>
      </AuthLayout>
    );
  }

  if (link.kind === "invalid") {
    return (
      <AuthLayout>
        <AuthStatusIcon tone="pink">
          <LinkIcon className="size-7" />
        </AuthStatusIcon>
        <AuthHeading title="This link can't be used">
          <p>
            {link.message ??
              "Reset links work once and expire after a short time. Ask for a new one and use the latest email we send."}
          </p>
        </AuthHeading>
        <div className="mt-6 space-y-3">
          <Link
            to="/forgot-password"
            className="clay-button flex h-12 w-full items-center justify-center rounded-full bg-primary px-5 text-sm font-black text-primary-foreground"
          >
            Send me a new link
          </Link>
          <Link
            to="/login"
            className="flex h-12 w-full items-center justify-center rounded-full bg-muted px-5 text-sm font-black text-foreground hover:bg-secondary"
          >
            Back to sign in
          </Link>
        </div>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout>
      <AuthStatusIcon>
        <KeyRound className="size-7" />
      </AuthStatusIcon>
      <AuthHeading title="Choose a new password">
        <p>
          For <span className="font-extrabold text-foreground">{link.email}</span>. Saving it signs
          you out everywhere else.
        </p>
      </AuthHeading>

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        {/* Lets password managers file the new password under the right account. */}
        <input
          type="email"
          name="username"
          autoComplete="username"
          value={link.email}
          readOnly
          hidden
        />
        <NewPasswordField
          id="new-password"
          label="New password"
          value={password}
          onChange={setPassword}
          placeholder={`At least ${PASSWORD_MIN_LENGTH} characters`}
          autoFocus
        />
        <NewPasswordField
          id="confirm-password"
          label="Confirm new password"
          value={confirm}
          onChange={setConfirm}
          placeholder="Type it again"
        />
        <p className="text-xs font-semibold text-muted-foreground">
          Longer is stronger: a few unrelated words make a good password. We'll stop you from using
          one that's known from a data breach.
        </p>
        <FormError message={error} />
        <SubmitButton busy={busy}>Save new password</SubmitButton>
      </form>
    </AuthLayout>
  );
}
