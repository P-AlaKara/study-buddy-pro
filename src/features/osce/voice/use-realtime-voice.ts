// Browser side of a live-voice consultation (OpenAI Realtime over WebRTC).
//
// The SDP offer is exchanged through our server (no credentials reach the
// browser); audio then flows directly to and from OpenAI. The hook exposes
// the conversation state the UI needs — who is speaking, live captions, the
// ordered transcript, audio levels — and handles mute, volume, connection
// loss and reconnection. It never invents dialogue: the transcript contains
// only what the speech service actually transcribed.
import { useCallback, useEffect, useRef, useState } from "react";
import type { VoiceTranscriptTurn } from "../engine.js";

export type VoiceStatus =
  "idle" | "connecting" | "live" | "reconnecting" | "interrupted" | "ended" | "error";
export type VoiceActivity = "listening" | "student_speaking" | "processing" | "patient_speaking";

export interface VoiceCaption {
  speaker: "student" | "patient";
  text: string;
}

interface TurnRecord {
  itemId: string;
  speaker: "student" | "patient";
  text: string;
  atSecond: number;
  final: boolean;
}

type ServerEvent = { type: string; [key: string]: unknown };

export interface RealtimeVoiceOptions {
  /** Exchange an SDP offer through the server; resolves with OpenAI's answer. */
  connect: (offerSdp: string, resume: VoiceTranscriptTurn[]) => Promise<{ sdp: string }>;
  /** Current station second, stamped on each new turn. */
  getAtSecond: () => number;
}

const SPEAKING_LEVEL = 0.035;

function rms(analyser: AnalyserNode, buffer: Float32Array<ArrayBuffer>): number {
  analyser.getFloatTimeDomainData(buffer);
  let sum = 0;
  for (const sample of buffer) sum += sample * sample;
  return Math.sqrt(sum / buffer.length);
}

export function useRealtimeVoice({ connect, getAtSecond }: RealtimeVoiceOptions) {
  const [status, setStatus] = useState<VoiceStatus>("idle");
  const [activity, setActivity] = useState<VoiceActivity>("listening");
  const [error, setError] = useState<string | null>(null);
  const [micMuted, setMicMutedState] = useState(false);
  const [patientMuted, setPatientMutedState] = useState(false);
  const [volume, setVolumeState] = useState(0.9);
  const [caption, setCaption] = useState<VoiceCaption | null>(null);
  const [transcript, setTranscript] = useState<VoiceTranscriptTurn[]>([]);
  const [levels, setLevels] = useState({ mic: 0, patient: 0 });

  const pcRef = useRef<RTCPeerConnection | null>(null);
  const dcRef = useRef<RTCDataChannel | null>(null);
  const micRef = useRef<MediaStream | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const contextRef = useRef<AudioContext | null>(null);
  const micAnalyserRef = useRef<AnalyserNode | null>(null);
  const patientAnalyserRef = useRef<AnalyserNode | null>(null);
  const rafRef = useRef<number | null>(null);
  const turnsRef = useRef<Map<string, TurnRecord>>(new Map());
  const orderRef = useRef<string[]>([]);
  const endingRef = useRef(false);
  const statusRef = useRef<VoiceStatus>("idle");
  const outputActiveRef = useRef(false);
  const lastPatientAudioRef = useRef(0);
  const captionTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const getAtSecondRef = useRef(getAtSecond);
  const connectRef = useRef(connect);
  getAtSecondRef.current = getAtSecond;
  connectRef.current = connect;

  const updateStatus = useCallback((next: VoiceStatus) => {
    statusRef.current = next;
    setStatus(next);
  }, []);

  const publishTranscript = useCallback(() => {
    const turns: VoiceTranscriptTurn[] = [];
    orderRef.current.forEach((itemId, index) => {
      const record = turnsRef.current.get(itemId);
      if (record && record.text.trim()) {
        turns.push({
          turn: index + 1,
          speaker: record.speaker,
          text: record.text.trim(),
          atSecond: record.atSecond,
        });
      }
    });
    setTranscript(turns);
  }, []);

  const ensureTurn = useCallback((itemId: string, speaker: TurnRecord["speaker"]) => {
    if (!turnsRef.current.has(itemId)) {
      turnsRef.current.set(itemId, {
        itemId,
        speaker,
        text: "",
        atSecond: Math.max(0, Math.floor(getAtSecondRef.current())),
        final: false,
      });
      orderRef.current.push(itemId);
    }
    return turnsRef.current.get(itemId)!;
  }, []);

  const showCaption = useCallback((next: VoiceCaption, holdMs = 0) => {
    if (captionTimerRef.current) clearTimeout(captionTimerRef.current);
    setCaption(next);
    if (holdMs) captionTimerRef.current = setTimeout(() => setCaption(null), holdMs);
  }, []);

  const handleEvent = useCallback(
    (event: ServerEvent) => {
      const itemId = typeof event["item_id"] === "string" ? (event["item_id"] as string) : null;
      switch (event.type) {
        case "input_audio_buffer.speech_started":
          setActivity("student_speaking");
          break;
        case "input_audio_buffer.speech_stopped":
          setActivity("processing");
          break;
        case "input_audio_buffer.committed":
          if (itemId) ensureTurn(itemId, "student");
          break;
        case "conversation.item.input_audio_transcription.delta":
          if (itemId) {
            const turn = ensureTurn(itemId, "student");
            turn.text += String(event["delta"] ?? "");
            showCaption({ speaker: "student", text: turn.text });
          }
          break;
        case "conversation.item.input_audio_transcription.completed":
          if (itemId) {
            const turn = ensureTurn(itemId, "student");
            turn.text = String(event["transcript"] ?? turn.text);
            turn.final = true;
            publishTranscript();
          }
          break;
        case "response.created":
          setActivity("processing");
          break;
        case "response.output_item.added": {
          const item = event["item"] as { id?: string; type?: string; role?: string } | undefined;
          if (item?.id && item.type === "message" && item.role === "assistant") {
            ensureTurn(item.id, "patient");
          }
          break;
        }
        case "response.output_audio_transcript.delta":
        case "response.audio_transcript.delta":
          if (itemId) {
            const turn = ensureTurn(itemId, "patient");
            turn.text += String(event["delta"] ?? "");
            showCaption({ speaker: "patient", text: turn.text });
          }
          break;
        case "response.output_audio_transcript.done":
        case "response.audio_transcript.done":
          if (itemId) {
            const turn = ensureTurn(itemId, "patient");
            turn.text = String(event["transcript"] ?? turn.text);
            turn.final = true;
            publishTranscript();
            showCaption({ speaker: "patient", text: turn.text }, 6000);
          }
          break;
        case "output_audio_buffer.started":
          outputActiveRef.current = true;
          setActivity("patient_speaking");
          break;
        case "output_audio_buffer.stopped":
        case "output_audio_buffer.cleared":
          outputActiveRef.current = false;
          setActivity("listening");
          break;
        case "response.done":
          if (!outputActiveRef.current) setActivity("listening");
          break;
        case "error": {
          const detail = event["error"] as { message?: string; type?: string } | undefined;
          console.warn("[OSCE voice] realtime error", detail?.type, detail?.message);
          break;
        }
        default:
          break;
      }
    },
    [ensureTurn, publishTranscript, showCaption],
  );

  const stopMeters = useCallback(() => {
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
  }, []);

  const startMeters = useCallback(() => {
    stopMeters();
    const micBuffer = new Float32Array(1024);
    const patientBuffer = new Float32Array(1024);
    let lastPublish = 0;
    const tick = (time: number) => {
      const mic = micAnalyserRef.current ? rms(micAnalyserRef.current, micBuffer) : 0;
      const patient = patientAnalyserRef.current
        ? rms(patientAnalyserRef.current, patientBuffer)
        : 0;
      if (patient > SPEAKING_LEVEL) lastPatientAudioRef.current = time;
      if (time - lastPublish > 90) {
        lastPublish = time;
        setLevels({ mic: Math.min(1, mic * 6), patient: Math.min(1, patient * 6) });
        // Fallback speaking detection when buffer events are unavailable.
        if (!outputActiveRef.current) {
          setActivity((current) =>
            time - lastPatientAudioRef.current < 350
              ? "patient_speaking"
              : current === "patient_speaking"
                ? "listening"
                : current,
          );
        }
      }
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
  }, [stopMeters]);

  const teardownConnection = useCallback(() => {
    dcRef.current?.close();
    pcRef.current?.close();
    dcRef.current = null;
    pcRef.current = null;
    patientAnalyserRef.current = null;
  }, []);

  const finalTranscript = useCallback((): VoiceTranscriptTurn[] => {
    const turns: VoiceTranscriptTurn[] = [];
    orderRef.current.forEach((itemId, index) => {
      const record = turnsRef.current.get(itemId);
      if (record && record.text.trim()) {
        turns.push({
          turn: index + 1,
          speaker: record.speaker,
          text: record.text.trim(),
          atSecond: record.atSecond,
        });
      }
    });
    return turns;
  }, []);

  const openConnection = useCallback(
    async (resume: VoiceTranscriptTurn[]) => {
      const mic = micRef.current;
      if (!mic) throw new Error("Microphone not available.");
      const pc = new RTCPeerConnection();
      pcRef.current = pc;
      const audio = audioRef.current ?? new Audio();
      audio.autoplay = true;
      audioRef.current = audio;
      pc.ontrack = (event) => {
        const [remote] = event.streams;
        if (!remote) return;
        audio.srcObject = remote;
        void audio.play().catch(() => undefined);
        const context = contextRef.current;
        if (context) {
          const analyser = context.createAnalyser();
          analyser.fftSize = 1024;
          context.createMediaStreamSource(remote).connect(analyser);
          patientAnalyserRef.current = analyser;
        }
      };
      for (const track of mic.getAudioTracks()) pc.addTrack(track, mic);
      const dc = pc.createDataChannel("oai-events");
      dcRef.current = dc;
      dc.onmessage = (message) => {
        try {
          handleEvent(JSON.parse(String(message.data)) as ServerEvent);
        } catch {
          // Ignore malformed events.
        }
      };
      const opened = new Promise<void>((resolve, reject) => {
        const timeout = setTimeout(
          () => reject(new Error("The voice connection timed out.")),
          15_000,
        );
        dc.onopen = () => {
          clearTimeout(timeout);
          resolve();
        };
      });
      dc.onclose = () => {
        if (!endingRef.current && dcRef.current === dc && statusRef.current === "live") {
          updateStatus("interrupted");
          setActivity("listening");
        }
      };
      pc.onconnectionstatechange = () => {
        if (pcRef.current !== pc || endingRef.current) return;
        if (pc.connectionState === "disconnected" || pc.connectionState === "failed") {
          if (statusRef.current === "live") updateStatus("interrupted");
        } else if (pc.connectionState === "connected" && statusRef.current === "interrupted") {
          updateStatus("live");
        }
      };
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      const answer = await connectRef.current(offer.sdp ?? "", resume);
      await pc.setRemoteDescription({ type: "answer", sdp: answer.sdp });
      await opened;
    },
    [handleEvent, updateStatus],
  );

  const start = useCallback(
    async (resume: VoiceTranscriptTurn[] = []) => {
      if (statusRef.current === "connecting" || statusRef.current === "live") return;
      endingRef.current = false;
      setError(null);
      updateStatus("connecting");
      try {
        if (!navigator.mediaDevices?.getUserMedia || typeof RTCPeerConnection === "undefined") {
          throw new Error(
            "This browser doesn't support live voice. Try a recent Chrome, Edge, Safari or Firefox.",
          );
        }
        const mic = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        });
        micRef.current = mic;
        for (const track of mic.getAudioTracks()) {
          track.enabled = !micMuted;
          track.onended = () => {
            if (!endingRef.current) {
              setError("Your microphone was disconnected.");
              updateStatus("interrupted");
            }
          };
        }
        const context = new AudioContext();
        contextRef.current = context;
        const micAnalyser = context.createAnalyser();
        micAnalyser.fftSize = 1024;
        context.createMediaStreamSource(mic).connect(micAnalyser);
        micAnalyserRef.current = micAnalyser;
        await openConnection(resume);
        startMeters();
        updateStatus("live");
        setActivity("listening");
      } catch (cause) {
        teardownConnection();
        const name = cause instanceof DOMException ? cause.name : "";
        setError(
          name === "NotAllowedError" || name === "SecurityError"
            ? "Microphone access was blocked. Allow microphone access in your browser settings, or continue in Guided."
            : name === "NotFoundError"
              ? "No microphone was found. Connect one, or continue in Guided."
              : cause instanceof Error
                ? cause.message
                : "The voice consultation could not start.",
        );
        updateStatus("error");
      }
    },
    [micMuted, openConnection, startMeters, teardownConnection, updateStatus],
  );

  const reconnect = useCallback(async () => {
    if (statusRef.current === "reconnecting") return;
    updateStatus("reconnecting");
    setError(null);
    teardownConnection();
    try {
      if (
        !micRef.current ||
        micRef.current.getAudioTracks().every((track) => track.readyState === "ended")
      ) {
        micRef.current = await navigator.mediaDevices.getUserMedia({ audio: true });
        const context = contextRef.current;
        if (context) {
          const micAnalyser = context.createAnalyser();
          micAnalyser.fftSize = 1024;
          context.createMediaStreamSource(micRef.current).connect(micAnalyser);
          micAnalyserRef.current = micAnalyser;
        }
      }
      await openConnection(finalTranscript());
      updateStatus("live");
      setActivity("listening");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Reconnection failed.");
      updateStatus("interrupted");
    }
  }, [finalTranscript, openConnection, teardownConnection, updateStatus]);

  const end = useCallback((): VoiceTranscriptTurn[] => {
    endingRef.current = true;
    stopMeters();
    teardownConnection();
    for (const track of micRef.current?.getTracks() ?? []) track.stop();
    micRef.current = null;
    void contextRef.current?.close().catch(() => undefined);
    contextRef.current = null;
    if (audioRef.current) audioRef.current.srcObject = null;
    updateStatus("ended");
    setActivity("listening");
    setCaption(null);
    return finalTranscript();
  }, [finalTranscript, stopMeters, teardownConnection, updateStatus]);

  /** Organiser-only instruction (e.g. the timed curveball); never spoken aloud. */
  const sendStageDirection = useCallback((text: string) => {
    const channel = dcRef.current;
    if (!channel || channel.readyState !== "open") return false;
    channel.send(
      JSON.stringify({
        type: "conversation.item.create",
        item: { type: "message", role: "system", content: [{ type: "input_text", text }] },
      }),
    );
    return true;
  }, []);

  const setMicMuted = useCallback((muted: boolean) => {
    setMicMutedState(muted);
    for (const track of micRef.current?.getAudioTracks() ?? []) track.enabled = !muted;
  }, []);

  const setPatientMuted = useCallback((muted: boolean) => {
    setPatientMutedState(muted);
    if (audioRef.current) audioRef.current.muted = muted;
  }, []);

  const setVolume = useCallback((value: number) => {
    setVolumeState(value);
    if (audioRef.current) audioRef.current.volume = value;
  }, []);

  useEffect(
    () => () => {
      endingRef.current = true;
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      dcRef.current?.close();
      pcRef.current?.close();
      for (const track of micRef.current?.getTracks() ?? []) track.stop();
      void contextRef.current?.close().catch(() => undefined);
      if (captionTimerRef.current) clearTimeout(captionTimerRef.current);
    },
    [],
  );

  return {
    status,
    activity,
    error,
    micMuted,
    patientMuted,
    volume,
    caption,
    transcript,
    levels,
    start,
    reconnect,
    end,
    finalTranscript,
    sendStageDirection,
    setMicMuted,
    setPatientMuted,
    setVolume,
  };
}

export type RealtimeVoice = ReturnType<typeof useRealtimeVoice>;
