// Server-only: deliver an email through Resend's HTTP API (no SDK needed).
//
// Keep Resend's open and click tracking OFF for this domain: click tracking
// rewrites links through Resend's servers, which would carry the account
// tokens in the URL.
import { randomUUID } from "node:crypto";

import { logError } from "@/lib/errors/log";
import { getEmailConfig } from "./config.server";
import type { EmailMessage } from "./templates.server";

const RESEND_URL = "https://api.resend.com/emails";
const TIMEOUT_MS = 10_000;

export async function sendEmail(message: EmailMessage): Promise<void> {
  const config = getEmailConfig();

  if (config.delivery === "log") {
    // Development only (enforced by the config): the text contains the link.
    console.info(
      `\n[email:${message.category}] to=${message.to}\nsubject: ${message.subject}\n\n${message.text}\n`,
    );
    return;
  }

  const response = await fetch(RESEND_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.apiKey}`,
      "Content-Type": "application/json",
      "User-Agent": "jua-server",
    },
    body: JSON.stringify({
      from: config.from,
      to: [message.to],
      subject: message.subject,
      html: message.html,
      text: message.text,
      ...(config.replyTo ? { reply_to: config.replyTo } : {}),
      tags: [{ name: "category", value: message.category }],
      // A unique id per message stops Gmail from threading repeated emails, so
      // the newest link isn't hidden under an older, expired one.
      headers: { "X-Entity-Ref-ID": randomUUID() },
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });

  if (!response.ok) {
    const detail = (await response.text().catch(() => "")).slice(0, 300);
    throw new Error(`Resend responded ${response.status}: ${detail}`);
  }
}

/**
 * Send without failing the request. Callers that must answer the same way
 * whatever happened (sign-up, forgot password) use this; failures go to the
 * logs. Returns whether the message was accepted.
 */
export async function sendEmailQuietly(message: EmailMessage, scope: string): Promise<boolean> {
  try {
    await sendEmail(message);
    return true;
  } catch (error) {
    logError({ scope, error, context: { category: message.category } });
    return false;
  }
}
