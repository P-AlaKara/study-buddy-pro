// Server-only JSON generation for OSCE text AI (free-form patients, marking,
// viva grading, narrative feedback). Gemini remains the default OSCE provider;
// OpenAI is used when Gemini is not configured or OSCE_TEXT_PROVIDER=openai.
// Output is always parsed and validated with Zod before use.
import type { z } from "zod";
import { generateGeminiJson, GeminiGenerationError } from "@/lib/gemini.server";
import { resolveModel } from "@/lib/openai.server";

export type OsceAiErrorCode =
  "unconfigured" | "timeout" | "provider" | "invalid_output" | "blocked" | "limit";

export class OsceAiError extends Error {
  constructor(
    message: string,
    readonly code: OsceAiErrorCode,
    options?: { cause?: unknown },
  ) {
    super(message, options);
    this.name = "OsceAiError";
  }
}

export function aiErrorCode(error: unknown): string {
  if (error instanceof OsceAiError || error instanceof GeminiGenerationError) return error.code;
  return "invalid_effect";
}

export function osceTextProvider(): "gemini" | "openai" | null {
  const gemini = Boolean(process.env["GEMINI_API_KEY"]);
  const openai = Boolean(process.env["OPENAI_API_KEY"]);
  const preferred = process.env["OSCE_TEXT_PROVIDER"];
  if (preferred === "openai" && openai) return "openai";
  if (preferred === "gemini" && gemini) return "gemini";
  if (gemini) return "gemini";
  return openai ? "openai" : null;
}

export async function generateOsceJson<T>(options: {
  system: string;
  prompt: string;
  schema: z.ZodType<T>;
  temperature?: number;
  maxOutputTokens?: number;
  timeoutMs?: number;
}): Promise<T> {
  const provider = osceTextProvider();
  if (!provider) throw new OsceAiError("AI practice is not configured.", "unconfigured");
  if (provider === "gemini") {
    return generateGeminiJson({
      systemInstruction: options.system,
      prompt: options.prompt,
      schema: options.schema,
      temperature: options.temperature ?? 0.2,
      maxOutputTokens: options.maxOutputTokens ?? 2048,
      timeoutMs: options.timeoutMs ?? 30_000,
    });
  }
  return generateOpenAIOsceJson(options, true);
}

async function generateOpenAIOsceJson<T>(
  options: {
    system: string;
    prompt: string;
    schema: z.ZodType<T>;
    temperature?: number;
    maxOutputTokens?: number;
    timeoutMs?: number;
  },
  retry: boolean,
): Promise<T> {
  const apiKey = process.env["OPENAI_API_KEY"];
  if (!apiKey) throw new OsceAiError("AI practice is not configured.", "unconfigured");
  const { default: OpenAI } = await import("openai");
  const client = new OpenAI({ apiKey, maxRetries: 0 });
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), options.timeoutMs ?? 30_000);
  try {
    const completion = await client.chat.completions.create(
      {
        model: process.env["OSCE_OPENAI_MODEL"] || resolveModel("grading"),
        messages: [
          { role: "system", content: options.system },
          { role: "user", content: options.prompt },
        ],
        response_format: { type: "json_object" },
        temperature: options.temperature ?? 0.2,
        max_completion_tokens: options.maxOutputTokens ?? 2048,
      },
      { signal: controller.signal },
    );
    const text = completion.choices[0]?.message.content ?? "";
    const parsed = options.schema.safeParse(JSON.parse(text));
    if (!parsed.success) {
      if (retry) return generateOpenAIOsceJson(options, false);
      throw new OsceAiError("The AI returned an unexpected response.", "invalid_output");
    }
    return parsed.data;
  } catch (error) {
    if (error instanceof OsceAiError) throw error;
    if (error instanceof SyntaxError) {
      if (retry) return generateOpenAIOsceJson(options, false);
      throw new OsceAiError("The AI returned an unexpected response.", "invalid_output", {
        cause: error,
      });
    }
    if (error instanceof Error && error.name === "AbortError") {
      throw new OsceAiError("The AI service timed out. Please try again.", "timeout", {
        cause: error,
      });
    }
    const status = (error as { status?: number })?.status;
    if (retry && (status === 429 || (status !== undefined && status >= 500))) {
      return generateOpenAIOsceJson(options, false);
    }
    console.error("[OSCE][OpenAI] text generation failed", { status });
    throw new OsceAiError("The AI service is temporarily unavailable.", "provider", {
      cause: error,
    });
  } finally {
    clearTimeout(timeout);
  }
}
