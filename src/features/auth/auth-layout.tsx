// Shared chrome for the signed-out account pages: sign in, register, forgot
// password, reset password, verify email.
import { useState, type ReactNode } from "react";
import { Eye, EyeOff, LoaderCircle, LockKeyhole } from "lucide-react";

import { BrandLogo } from "@/components/brand-logo";

export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="grid min-h-[100dvh] place-items-center bg-background px-4 py-12">
      <div className="w-full max-w-md">
        <BrandLogo
          className="mb-6 justify-center gap-3"
          markClassName="size-12"
          wordmarkClassName="h-10"
        />
        <div className="clay-card bg-card p-6 sm:p-8">{children}</div>
      </div>
    </main>
  );
}

/** Rounded icon tile above a status heading ("Check your inbox", …). */
export function AuthStatusIcon({
  children,
  tone = "lavender",
}: {
  children: ReactNode;
  tone?: "lavender" | "mint" | "pink";
}) {
  const tones = {
    lavender: "bg-lavender-soft text-primary",
    mint: "bg-mint-soft text-emerald-700",
    pink: "bg-pink-soft text-red-600",
  } as const;
  return (
    <span
      aria-hidden="true"
      className={`mb-5 flex size-14 items-center justify-center rounded-3xl ${tones[tone]}`}
    >
      {children}
    </span>
  );
}

export function AuthHeading({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <>
      <h1 className="text-2xl font-black text-foreground">{title}</h1>
      {children && (
        <div className="mt-2 text-sm font-semibold text-muted-foreground">{children}</div>
      )}
    </>
  );
}

export function Field({
  id,
  label,
  icon,
  aside,
  children,
}: {
  id: string;
  label: string;
  icon: ReactNode;
  /** Right-aligned beside the label, e.g. a "Forgot password?" link. */
  aside?: ReactNode;
  children: ReactNode;
}) {
  const labelEl = (
    <label htmlFor={id} className="text-sm font-extrabold text-foreground">
      {label}
    </label>
  );
  return (
    <div className="space-y-1.5 text-left">
      {aside ? (
        <div className="flex items-baseline justify-between gap-3">
          {labelEl}
          {aside}
        </div>
      ) : (
        labelEl
      )}
      <div className="flex items-center gap-2 rounded-2xl bg-muted px-4 focus-within:ring-2 focus-within:ring-primary">
        {icon}
        {children}
      </div>
    </div>
  );
}

/** Password input with a show/hide toggle, for choosing a new password. */
export function NewPasswordField({
  id,
  label,
  value,
  onChange,
  placeholder,
  autoFocus,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  autoFocus?: boolean;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <Field id={id} label={label} icon={<LockKeyhole className="size-4 text-muted-foreground" />}>
      <input
        id={id}
        type={visible ? "text" : "password"}
        required
        autoComplete="new-password"
        autoFocus={autoFocus}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-12 min-w-0 flex-1 bg-transparent text-sm font-bold outline-none"
        placeholder={placeholder}
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? "Hide password" : "Show password"}
        aria-pressed={visible}
        className="-mr-2 flex size-9 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:text-foreground"
      >
        {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </button>
    </Field>
  );
}

export function FormError({ message }: { message: string }) {
  if (!message) return null;
  return (
    <p className="text-sm font-bold text-red-600" role="alert">
      {message}
    </p>
  );
}

export function SubmitButton({
  busy,
  disabled,
  children,
  type = "submit",
  onClick,
  variant = "primary",
}: {
  busy?: boolean;
  disabled?: boolean;
  children: ReactNode;
  type?: "submit" | "button";
  onClick?: () => void;
  variant?: "primary" | "quiet";
}) {
  const look =
    variant === "primary"
      ? "clay-button bg-primary text-primary-foreground"
      : "bg-muted text-foreground hover:bg-secondary";
  return (
    <button
      type={type}
      onClick={onClick}
      disabled={busy || disabled}
      className={`flex h-12 w-full items-center justify-center gap-2 rounded-full px-5 text-sm font-black disabled:opacity-60 ${look}`}
    >
      {busy && <LoaderCircle className="size-4 animate-spin" />}
      {children}
    </button>
  );
}
