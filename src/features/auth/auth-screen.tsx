import { useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { LoaderCircle, Mail, LockKeyhole, User, GraduationCap, Stethoscope } from "lucide-react";
import { userMessage } from "@/lib/errors/classify";
import { logProblem } from "@/lib/log-problem";
import { signIn, signUp, type AccountRole } from "./auth.functions";
import { resendVerificationEmail } from "./account-links.functions";
import { VERIFY_LINK_TTL_HOURS } from "./auth-links";
import { AuthLayout, Field } from "./auth-layout";
import { CheckInbox } from "./check-inbox";

type Mode = "signin" | "signup";

/** Waiting for the owner to open the verification link we emailed. */
interface Pending {
  email: string;
  reason: "signup" | "signin";
}

export function AuthScreen({ mode, redirectTo }: { mode: Mode; redirectTo?: string }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [role, setRole] = useState<AccountRole>("student");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState<Pending | null>(null);

  const isSignup = mode === "signup";

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (isSignup) {
        const result = await signUp({
          data: { email, password, displayName: displayName.trim() || undefined, role },
        });
        setPassword("");
        setPending({ email: result.email, reason: "signup" });
        return;
      }
      const result = await signIn({ data: { email, password } });
      if (result.status === "verify_email") {
        setPassword("");
        setPending({ email: result.email, reason: "signin" });
        return;
      }
      queryClient.clear();
      if (redirectTo) await navigate({ href: redirectTo });
      else await navigate({ to: "/" });
    } catch (err) {
      logProblem(isSignup ? "Auth: sign up" : "Auth: sign in", err);
      setError(
        userMessage(
          err,
          isSignup
            ? "We couldn't create your account. Please try again."
            : "We couldn't sign you in. Please try again.",
        ),
      );
    } finally {
      setBusy(false);
    }
  }

  if (pending) {
    return (
      <AuthLayout>
        <CheckInbox
          title={pending.reason === "signup" ? "Check your inbox" : "Confirm your email first"}
          email={pending.email}
          onResend={() => resendVerificationEmail({ data: { email: pending.email } })}
          footer={
            <button
              type="button"
              onClick={() => setPending(null)}
              className="font-black text-primary hover:underline"
            >
              {pending.reason === "signup" ? "Use a different email" : "Back to sign in"}
            </button>
          }
        >
          {pending.reason === "signup" ? (
            <p>
              We've sent an email to the address below. Follow the link inside to finish setting up
              your account. Links expire after {VERIFY_LINK_TTL_HOURS} hours.
            </p>
          ) : (
            <p>
              Your account isn't confirmed yet, so we've sent a new confirmation link to the address
              below. Open it to finish signing in.
            </p>
          )}
        </CheckInbox>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout>
      <h1 className="text-2xl font-black text-foreground">
        {isSignup ? "Create your account" : "Welcome back"}
      </h1>
      <p className="mt-2 text-sm font-semibold text-muted-foreground">
        {isSignup
          ? "Create an account to study cases, OSCE stations, labs and flashcards."
          : "Sign in to pick up where you left off."}
      </p>

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        {isSignup && (
          <div className="space-y-1.5 text-left">
            <span className="text-sm font-extrabold text-foreground">I'm joining as a…</span>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { value: "student", label: "Student", icon: GraduationCap },
                  { value: "coach", label: "USMLE coach", icon: Stethoscope },
                ] as const
              ).map((option) => {
                const selected = role === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => setRole(option.value)}
                    aria-pressed={selected}
                    className={`flex items-center gap-2 rounded-2xl px-4 py-3 text-sm font-extrabold transition-colors ${
                      selected
                        ? "bg-primary text-primary-foreground"
                        : "bg-muted text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <option.icon className="size-4" />
                    {option.label}
                  </button>
                );
              })}
            </div>
            <p className="text-xs font-semibold text-muted-foreground">
              {role === "coach"
                ? "Create classes, post announcements and message your students. An admin reviews new coach profiles before students can see them."
                : "Study cases, OSCE stations and flashcards, and join coaching classes."}
            </p>
          </div>
        )}

        {isSignup && (
          <Field
            id="name"
            label={role === "coach" ? "Full name" : "Display name (optional)"}
            icon={<User className="size-4 text-muted-foreground" />}
          >
            <input
              id="name"
              type="text"
              autoComplete="name"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="h-12 min-w-0 flex-1 bg-transparent text-sm font-bold outline-none"
              placeholder="Shown on your profile"
            />
          </Field>
        )}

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
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="h-12 min-w-0 flex-1 bg-transparent text-sm font-bold outline-none"
            placeholder="you@university.edu"
          />
        </Field>

        <Field
          id="password"
          label="Password"
          icon={<LockKeyhole className="size-4 text-muted-foreground" />}
          aside={
            isSignup ? undefined : (
              <Link
                to="/forgot-password"
                className="text-xs font-extrabold text-primary hover:underline"
              >
                Forgot password?
              </Link>
            )
          }
        >
          <input
            id="password"
            type="password"
            required
            minLength={isSignup ? 8 : undefined}
            autoComplete={isSignup ? "new-password" : "current-password"}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="h-12 min-w-0 flex-1 bg-transparent text-sm font-bold outline-none"
            placeholder={isSignup ? "At least 8 characters" : "Your password"}
          />
        </Field>

        {error && (
          <p className="text-sm font-bold text-red-600" role="alert">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={busy}
          className="clay-button flex h-12 w-full items-center justify-center gap-2 rounded-full bg-primary px-5 text-sm font-black text-primary-foreground disabled:opacity-60"
        >
          {busy && <LoaderCircle className="size-4 animate-spin" />}
          {isSignup ? "Create account" : "Sign in"}
        </button>
      </form>

      <p className="mt-6 text-center text-sm font-semibold text-muted-foreground">
        {isSignup ? (
          <>
            Already have an account?{" "}
            <Link to="/login" className="font-black text-primary hover:underline">
              Sign in
            </Link>
          </>
        ) : (
          <>
            New to Jua?{" "}
            <Link to="/register" className="font-black text-primary hover:underline">
              Create an account
            </Link>
          </>
        )}
      </p>
    </AuthLayout>
  );
}
