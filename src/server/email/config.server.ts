// Server-only email configuration.
//
//   RESEND_API_KEY  Resend API key. Required in production.
//   EMAIL_FROM      Sender, default "Jua <noreply@jualearn.com>". Its domain must
//                   be verified in Resend.
//   EMAIL_REPLY_TO  Optional Reply-To address.
//   APP_URL         Origin used in emailed links. Default https://jualearn.com in
//                   production, http://localhost:8080 in development. Links are
//                   NEVER built from the request's Host header: a forged Host
//                   would otherwise send password-reset tokens to another site.
//   EMAIL_DELIVERY  "log" (development only) prints emails to the server console
//                   instead of sending them. Without RESEND_API_KEY, development
//                   logs by default.
import { AppError } from "@/lib/errors/app-error";

export type EmailDelivery = "resend" | "log";

export interface EmailConfig {
  delivery: EmailDelivery;
  apiKey: string | null;
  from: string;
  replyTo: string | null;
  /** Origin only, no trailing slash: "https://jualearn.com". */
  appUrl: string;
}

const DEFAULT_FROM = "Jua <noreply@jualearn.com>";
const PRODUCTION_URL = "https://jualearn.com";
const DEVELOPMENT_URL = "http://localhost:8080";

type Env = Record<string, string | undefined>;

function headerSafe(name: string, value: string): string {
  if (/[\r\n]/.test(value) || !value.includes("@")) {
    throw new Error(`${name} must be a single email address or "Name <address>".`);
  }
  return value;
}

function parseAppUrl(raw: string, production: boolean): string {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("APP_URL must be an absolute URL such as https://jualearn.com.");
  }
  if (url.protocol !== "https:" && !(url.protocol === "http:" && !production)) {
    throw new Error("APP_URL must use https in production.");
  }
  if (url.pathname !== "/" || url.search || url.hash || url.username || url.password) {
    throw new Error("APP_URL must be an origin only, such as https://jualearn.com.");
  }
  return url.origin;
}

/** Pure: read and validate the configuration from an environment. Throws when invalid. */
export function readEmailConfig(env: Env): EmailConfig {
  const production = env["NODE_ENV"] === "production";
  const apiKey = env["RESEND_API_KEY"]?.trim() || null;

  let delivery: EmailDelivery;
  if (env["EMAIL_DELIVERY"] === "log" && !production) delivery = "log";
  else if (apiKey) delivery = "resend";
  else if (!production) delivery = "log";
  else throw new Error("Missing RESEND_API_KEY: account emails can't be sent.");

  const replyTo = env["EMAIL_REPLY_TO"]?.trim() || null;
  return {
    delivery,
    apiKey,
    from: headerSafe("EMAIL_FROM", env["EMAIL_FROM"]?.trim() || DEFAULT_FROM),
    replyTo: replyTo ? headerSafe("EMAIL_REPLY_TO", replyTo) : null,
    appUrl: parseAppUrl(
      env["APP_URL"]?.trim() || (production ? PRODUCTION_URL : DEVELOPMENT_URL),
      production,
    ),
  };
}

let cached: EmailConfig | undefined;

export function getEmailConfig(): EmailConfig {
  cached ??= readEmailConfig(process.env);
  return cached;
}

/**
 * Fail before doing anything when email can't work at all (a deploy without
 * RESEND_API_KEY), rather than creating accounts nobody can verify. Every
 * caller hits this the same way, so it reveals nothing about any account.
 */
export function assertEmailConfigured(): EmailConfig {
  try {
    return getEmailConfig();
  } catch (cause) {
    throw new AppError("We can't send emails right now. Please try again later.", "unavailable", {
      cause,
    });
  }
}

/** Absolute link to an app page with the token in the fragment. */
export function linkWithToken(path: string, token: string): string {
  return `${getEmailConfig().appUrl}${path}#token=${token}`;
}

export function appLink(path: string): string {
  return `${getEmailConfig().appUrl}${path}`;
}
