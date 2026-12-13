// Server-only checks for a password being set (sign-up, reset), on top of the
// length rules in newPasswordSchema. Following NIST SP 800-63B: no
// composition rules, but refuse passwords that are the email address or are
// known from data breaches.
import { AppError } from "@/lib/errors/app-error";
import { isPasswordBreached } from "./breached-password.server";

export async function assertNewPasswordAllowed(password: string, email: string): Promise<void> {
  const normalized = password.trim().toLowerCase();
  const local = email.split("@")[0] ?? "";
  if (normalized === email.toLowerCase() || (local.length >= 4 && normalized === local)) {
    throw new AppError(
      "Your password can't be your email address. Choose something else.",
      "validation",
    );
  }
  if ((await isPasswordBreached(password)) === true) {
    throw new AppError(
      "This password has appeared in a data breach, so it isn't safe to use. Choose a different one.",
      "validation",
    );
  }
}
