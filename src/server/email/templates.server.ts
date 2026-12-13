// Server-only: the account emails. Pure functions (no I/O) so they can be
// tested and previewed. Every message has an HTML and a plain-text part.
//
// Rules: nothing a requester typed (names, notes) goes into an email, only
// the recipient address and links we built ourselves; and everything is
// HTML-escaped all the same. Inline styles only, table layout, for mail
// clients.
import { RESET_LINK_TTL_MINUTES, VERIFY_LINK_TTL_HOURS } from "../../features/auth/auth-links";

export type EmailCategory =
  "email_verification" | "password_reset" | "password_changed" | "account_exists";

export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
  text: string;
  /** Resend tag; letters, digits, underscores and dashes only. */
  category: EmailCategory;
}

// Hosted brand icon. Always the production origin so the image loads even in
// emails sent from development.
const LOGO_URL = "https://jualearn.com/favicon-192.png";

const COLORS = {
  page: "#f8f9fc",
  card: "#ffffff",
  text: "#262a3d",
  muted: "#6a6e7e",
  // A deeper shade of the brand purple: 5.9:1 against white text (WCAG AA).
  button: "#7a4bbb",
  link: "#6d3fb3",
} as const;

const FONT =
  "'Nunito Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

interface Layout {
  to: string;
  subject: string;
  /** Inbox preview line. */
  preheader: string;
  heading: string;
  paragraphs: string[];
  action?: { label: string; url: string };
  /** Smaller print under the button. */
  notes: string[];
  /** Optional extra link shown after the notes. */
  secondary?: { lead: string; label: string; url: string };
}

function render(layout: Layout): { html: string; text: string } {
  const p = (content: string, style = "") =>
    `<p style="margin:0 0 16px;font-size:16px;line-height:1.6;color:${COLORS.text};${style}">${content}</p>`;

  const actionHtml = layout.action
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 24px;">
<tr><td style="border-radius:999px;background:${COLORS.button};">
<a href="${escapeHtml(layout.action.url)}" target="_blank" rel="noopener" style="display:inline-block;padding:14px 28px;font-family:${FONT};font-size:16px;font-weight:800;color:#ffffff;text-decoration:none;border-radius:999px;">${escapeHtml(layout.action.label)}</a>
</td></tr></table>
${p(
  `Button not working? Paste this link into your browser:<br><a href="${escapeHtml(layout.action.url)}" style="color:${COLORS.link};word-break:break-all;">${escapeHtml(layout.action.url)}</a>`,
  `font-size:13px;color:${COLORS.muted};`,
)}`
    : "";

  const secondaryHtml = layout.secondary
    ? p(
        `${escapeHtml(layout.secondary.lead)} <a href="${escapeHtml(layout.secondary.url)}" style="color:${COLORS.link};font-weight:700;">${escapeHtml(layout.secondary.label)}</a>`,
        `font-size:14px;color:${COLORS.muted};`,
      )
    : "";

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>${escapeHtml(layout.subject)}</title>
</head>
<body style="margin:0;padding:0;background:${COLORS.page};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;">${escapeHtml(layout.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${COLORS.page};">
<tr><td align="center" style="padding:32px 16px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;">
<tr><td style="padding:0 4px 20px;">
<img src="${LOGO_URL}" width="48" height="48" alt="Jua" style="display:block;border:0;border-radius:12px;">
</td></tr>
<tr><td style="background:${COLORS.card};border-radius:24px;padding:32px 28px;font-family:${FONT};">
<h1 style="margin:0 0 16px;font-size:24px;line-height:1.3;font-weight:800;color:${COLORS.text};">${escapeHtml(layout.heading)}</h1>
${layout.paragraphs.map((text) => p(escapeHtml(text))).join("\n")}
${actionHtml}
${layout.notes.map((text) => p(escapeHtml(text), `font-size:14px;color:${COLORS.muted};`)).join("\n")}
${secondaryHtml}
</td></tr>
<tr><td style="padding:20px 4px 0;font-family:${FONT};font-size:12px;line-height:1.6;color:${COLORS.muted};">
Jua · jualearn.com<br>
This email was sent to ${escapeHtml(layout.to)} about your Jua account.
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;

  const text = [
    layout.heading,
    "",
    ...layout.paragraphs.flatMap((line) => [line, ""]),
    ...(layout.action ? [`${layout.action.label}: ${layout.action.url}`, ""] : []),
    ...layout.notes.flatMap((line) => [line, ""]),
    ...(layout.secondary
      ? [`${layout.secondary.lead} ${layout.secondary.label}: ${layout.secondary.url}`, ""]
      : []),
    "--",
    "Jua · jualearn.com",
    `This email was sent to ${layout.to} about your Jua account.`,
  ].join("\n");

  return { html, text };
}

export function verificationEmail(input: { to: string; url: string }): EmailMessage {
  const subject = "Confirm your email for Jua";
  return {
    to: input.to,
    subject,
    category: "email_verification",
    ...render({
      to: input.to,
      subject,
      preheader: "Confirm your email address to finish setting up your Jua account.",
      heading: "Confirm your email",
      paragraphs: [
        "Confirm that this is your email address to finish setting up your Jua account.",
      ],
      action: { label: "Confirm email", url: input.url },
      notes: [
        `This link expires in ${VERIFY_LINK_TTL_HOURS} hours and works once.`,
        "If you didn't create a Jua account, ignore this email. Nobody can use the account until this address is confirmed.",
      ],
    }),
  };
}

export function passwordResetEmail(input: { to: string; url: string }): EmailMessage {
  const subject = "Reset your Jua password";
  return {
    to: input.to,
    subject,
    category: "password_reset",
    ...render({
      to: input.to,
      subject,
      preheader: "Use this link to choose a new password for your Jua account.",
      heading: "Reset your password",
      paragraphs: [
        "We got a request to reset the password for the Jua account that uses this email address. Use the button below to choose a new one.",
      ],
      action: { label: "Choose a new password", url: input.url },
      notes: [
        `This link expires in ${RESET_LINK_TTL_MINUTES} minutes and works once. Resetting your password signs you out on every device.`,
        "If you didn't ask for this, ignore this email. Your password won't change.",
      ],
    }),
  };
}

export function passwordChangedEmail(input: { to: string; resetUrl: string }): EmailMessage {
  const subject = "Your Jua password was changed";
  return {
    to: input.to,
    subject,
    category: "password_changed",
    ...render({
      to: input.to,
      subject,
      preheader: "Every device that was signed in to your Jua account has been signed out.",
      heading: "Your password was changed",
      paragraphs: [
        "The password for your Jua account was just changed, and every device that was signed in has been signed out.",
        "If you made this change, there's nothing else to do.",
      ],
      notes: [],
      secondary: {
        lead: "Didn't change it? Someone may have access to your email.",
        label: "Reset your password now",
        url: input.resetUrl,
      },
    }),
  };
}

export function accountExistsEmail(input: {
  to: string;
  signInUrl: string;
  resetUrl: string;
  verified: boolean;
}): EmailMessage {
  const subject = "You already have a Jua account";
  return {
    to: input.to,
    subject,
    category: "account_exists",
    ...render({
      to: input.to,
      subject,
      preheader: "Someone tried to create a new Jua account with this email address.",
      heading: "You already have an account",
      paragraphs: input.verified
        ? [
            "Someone, hopefully you, tried to create a Jua account with this email address. There's already an account for it, so nothing new was created.",
            "Sign in with your existing password.",
          ]
        : [
            "Someone, hopefully you, tried to create a Jua account with this email address. An account for it already exists but its email hasn't been confirmed yet.",
            "Sign in with the password you chose and we'll send you a new confirmation link. If you don't remember it, reset your password: that confirms your email too.",
          ],
      action: { label: "Sign in", url: input.signInUrl },
      notes: ["If this wasn't you, ignore this email. Your account hasn't changed."],
      secondary: {
        lead: "Forgotten your password?",
        label: "Reset it",
        url: input.resetUrl,
      },
    }),
  };
}
