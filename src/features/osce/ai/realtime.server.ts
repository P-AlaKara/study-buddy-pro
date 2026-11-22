// OpenAI Realtime (speech-to-speech) for live-voice OSCE consultations.
//
// We use the server-side "unified" WebRTC handshake: the browser sends its SDP
// offer to our server function, which forwards it with the session config to
// POST /v1/realtime/calls using the standard API key and returns the SDP answer.
// Audio then flows directly between the browser and OpenAI (low latency), no
// credential — not even an ephemeral one — reaches the client, and the server
// keeps the call ID so stale calls can be hung up to cap cost.
//
// Model: gpt-realtime-2.1-mini (lowest-cost current realtime tier; the older
// gpt-realtime-mini is deprecated with shutdown on 2027-01-20). Override with
// OPENAI_REALTIME_MODEL, e.g. gpt-realtime-2.1 for higher quality.
import { OsceAiError } from "./text-model.server";

const CALLS_URL = "https://api.openai.com/v1/realtime/calls";

export function realtimeModel(): string {
  return process.env["OPENAI_REALTIME_MODEL"] || "gpt-realtime-2.1-mini";
}

function transcriptionModel(): string {
  return process.env["OPENAI_REALTIME_TRANSCRIBE_MODEL"] || "gpt-transcribe";
}

function sessionConfig(instructions: string, voice: string, fallback: boolean) {
  return {
    type: "realtime",
    model: realtimeModel(),
    instructions,
    output_modalities: ["audio"],
    audio: {
      input: {
        // Captions and the transcript the examiner marks from.
        transcription: fallback
          ? { model: "gpt-4o-mini-transcribe" }
          : { model: transcriptionModel(), language: "en" },
        // Semantic turn-taking waits for the speaker to finish a thought,
        // which suits clinical conversations with natural pauses.
        turn_detection: fallback
          ? {
              type: "server_vad",
              silence_duration_ms: 700,
              create_response: true,
              interrupt_response: true,
            }
          : {
              type: "semantic_vad",
              eagerness: "medium",
              create_response: true,
              interrupt_response: true,
            },
        noise_reduction: { type: "near_field" },
      },
      output: { voice },
    },
  };
}

/** Exchange the browser's SDP offer for OpenAI's SDP answer. */
export async function createRealtimeCall(input: {
  sdp: string;
  instructions: string;
  voice: string;
}): Promise<{ sdp: string; callId: string | null; model: string }> {
  const apiKey = process.env["OPENAI_API_KEY"];
  if (!apiKey) throw new OsceAiError("Voice is unavailable right now.", "unconfigured");
  let lastStatus = 0;
  for (const fallback of [false, true]) {
    const form = new FormData();
    form.set("sdp", input.sdp);
    form.set("session", JSON.stringify(sessionConfig(input.instructions, input.voice, fallback)));
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12_000);
    try {
      const response = await fetch(CALLS_URL, {
        method: "POST",
        signal: controller.signal,
        headers: { authorization: `Bearer ${apiKey}` },
        body: form,
      });
      if (response.ok) {
        const location = response.headers.get("location") ?? "";
        return {
          sdp: await response.text(),
          callId: location ? (location.split("/").filter(Boolean).at(-1) ?? null) : null,
          model: realtimeModel(),
        };
      }
      lastStatus = response.status;
      const detail = await response.text().catch(() => "");
      console.error("[OSCE][Realtime] call setup failed", {
        status: response.status,
        fallback,
        detail: detail.slice(0, 300),
      });
      // Only a rejected configuration is worth retrying with the conservative one.
      if (response.status !== 400) break;
    } catch (error) {
      if (error instanceof Error && error.name === "AbortError") {
        throw new OsceAiError("The voice service took too long to answer.", "timeout");
      }
      throw new OsceAiError("The voice service is unavailable.", "provider", { cause: error });
    } finally {
      clearTimeout(timeout);
    }
  }
  if (lastStatus === 429) {
    throw new OsceAiError("The voice service is busy. Please try again shortly.", "limit");
  }
  throw new OsceAiError("The voice service is unavailable right now.", "provider");
}

/** Best-effort hang-up so an abandoned call cannot keep accruing cost. */
export async function hangupRealtimeCall(callId: string | null | undefined): Promise<void> {
  const apiKey = process.env["OPENAI_API_KEY"];
  if (!apiKey || !callId) return;
  try {
    await fetch(`${CALLS_URL}/${encodeURIComponent(callId)}/hangup`, {
      method: "POST",
      headers: { authorization: `Bearer ${apiKey}` },
      signal: AbortSignal.timeout(5_000),
    });
  } catch {
    // The call may already be closed.
  }
}
