// Voice readiness check. Runs before the door note so no station time is spent
// configuring audio. The microphone is released when this screen closes; the
// consultation re-opens it (without a second permission prompt).
import { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Captions,
  Check,
  ChevronLeft,
  History,
  Mic,
  MicOff,
  PhoneOff,
  ShieldCheck,
  Volume2,
} from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { useCompactLayout } from "@/hooks/use-compact-layout";
import { OsceActionBar, OsceAppBar } from "../components/compact-chrome.js";
import { OsceTourButton, useOsceTourPage } from "../tour/osce-tour.js";

type MicState = "unknown" | "requesting" | "granted" | "denied" | "missing" | "unsupported";

function playChime() {
  const context = new AudioContext();
  const now = context.currentTime;
  [523.25, 659.25, 783.99].forEach((frequency, index) => {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0, now + index * 0.18);
    gain.gain.linearRampToValueAtTime(0.18, now + index * 0.18 + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, now + index * 0.18 + 0.35);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(now + index * 0.18);
    oscillator.stop(now + index * 0.18 + 0.4);
  });
  setTimeout(() => void context.close(), 1200);
}

export function VoiceCheck({
  patientName,
  captions,
  onCaptionsChange,
  onReady,
  onUseGuided,
  onBack,
}: {
  patientName: string;
  captions: boolean;
  onCaptionsChange: (value: boolean) => void;
  onReady: () => void;
  onUseGuided: () => void;
  onBack: () => void;
}) {
  const [micState, setMicState] = useState<MicState>("unknown");
  const [level, setLevel] = useState(0);
  const [heardVoice, setHeardVoice] = useState(false);
  const [outputConfirmed, setOutputConfirmed] = useState(false);
  const streamRef = useRef<MediaStream | null>(null);
  const contextRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (typeof navigator === "undefined") return;
    if (!navigator.mediaDevices?.getUserMedia || typeof RTCPeerConnection === "undefined") {
      setMicState("unsupported");
    }
  }, []);

  useEffect(
    () => () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      for (const track of streamRef.current?.getTracks() ?? []) track.stop();
      void contextRef.current?.close().catch(() => undefined);
    },
    [],
  );

  async function requestMicrophone() {
    setMicState("requesting");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
      });
      streamRef.current = stream;
      const context = new AudioContext();
      contextRef.current = context;
      const analyser = context.createAnalyser();
      analyser.fftSize = 1024;
      context.createMediaStreamSource(stream).connect(analyser);
      const buffer = new Float32Array(1024);
      const tick = () => {
        analyser.getFloatTimeDomainData(buffer);
        let sum = 0;
        for (const sample of buffer) sum += sample * sample;
        const value = Math.min(1, Math.sqrt(sum / buffer.length) * 7);
        setLevel(value);
        if (value > 0.18) setHeardVoice(true);
        rafRef.current = requestAnimationFrame(tick);
      };
      rafRef.current = requestAnimationFrame(tick);
      setMicState("granted");
    } catch (error) {
      const name = error instanceof DOMException ? error.name : "";
      setMicState(
        name === "NotFoundError" || name === "OverconstrainedError" ? "missing" : "denied",
      );
    }
  }

  function finish() {
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    for (const track of streamRef.current?.getTracks() ?? []) track.stop();
    streamRef.current = null;
    onReady();
  }

  const blocked = micState === "denied" || micState === "missing" || micState === "unsupported";
  useOsceTourPage({ page: "voice_check", stationKind: "conversation", format: "voice" });
  const compact = useCompactLayout();

  return (
    <main className="mx-auto max-w-4xl space-y-4 pb-8">
      {compact ? (
        <OsceAppBar
          back={
            <button
              type="button"
              onClick={onBack}
              aria-label="Back to setup"
              className="compact-icon-button"
            >
              <ChevronLeft className="size-5" aria-hidden="true" />
            </button>
          }
          title="Voice check"
          end={<OsceTourButton variant="icon" />}
        />
      ) : (
        <div className="flex justify-end">
          <OsceTourButton />
        </div>
      )}
      <section
        data-osce-tour="voice-check"
        className="clay-card overflow-hidden bg-card"
        aria-labelledby="voice-check-title"
      >
        <div className="bg-gradient-to-br from-pink-soft via-card to-lavender-soft p-6 md:p-8">
          <p className="text-[10px] font-black uppercase tracking-[0.16em] text-pink">
            Voice · Before you begin
          </p>
          <h1 id="voice-check-title" className="mt-1 text-2xl font-black md:text-3xl">
            Get ready to speak with {patientName}
          </h1>
          <p className="mt-2 max-w-2xl text-sm font-semibold text-muted-foreground">
            The station clock won't start until you enter the room. Check your microphone and sound
            first — it takes under a minute.
          </p>
        </div>

        <ol className="grid gap-4 p-6 md:grid-cols-2 md:p-8">
          <li className="rounded-[22px] bg-muted/60 p-4">
            <p className="flex items-center gap-2 text-sm font-black">
              <Mic className="size-4" aria-hidden="true" /> 1. Microphone
            </p>
            {micState === "unknown" || micState === "requesting" ? (
              <>
                <p className="mt-2 text-xs font-semibold text-muted-foreground">
                  Your browser will ask for permission to use the microphone.
                </p>
                <button
                  type="button"
                  onClick={() => void requestMicrophone()}
                  disabled={micState === "requesting"}
                  className="clay-button mt-3 inline-flex items-center gap-2 bg-pink px-4 py-2.5 text-xs font-black text-primary-foreground disabled:opacity-60"
                >
                  <Mic className="size-4" aria-hidden="true" />
                  {micState === "requesting" ? "Waiting for permission…" : "Allow microphone"}
                </button>
              </>
            ) : micState === "granted" ? (
              <>
                <p className="mt-2 text-xs font-semibold text-muted-foreground">
                  Say a few words — the bar should move.
                </p>
                <div
                  className="mt-3 h-3 overflow-hidden rounded-full bg-card shadow-inner"
                  role="meter"
                  aria-label="Microphone level"
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.round(level * 100)}
                >
                  <div
                    className="progress-gradient h-full rounded-full transition-[width] duration-75"
                    style={{ width: `${Math.max(4, level * 100)}%` }}
                  />
                </div>
                <p
                  className={`mt-2 flex items-center gap-1.5 text-xs font-black ${heardVoice ? "text-emerald-800" : "text-muted-foreground"}`}
                >
                  {heardVoice ? <Check className="size-3.5" aria-hidden="true" /> : null}
                  {heardVoice ? "We can hear you." : "Listening for your voice…"}
                </p>
              </>
            ) : (
              <div
                className="mt-2 rounded-2xl bg-pink-soft p-3 text-xs font-bold text-rose-900"
                role="alert"
              >
                <p className="flex items-center gap-1.5">
                  <MicOff className="size-4" aria-hidden="true" />
                  {micState === "unsupported"
                    ? "This browser or device doesn't support live voice."
                    : micState === "missing"
                      ? "No microphone was found."
                      : "Microphone access was blocked."}
                </p>
                {micState === "denied" && (
                  <p className="mt-1 font-semibold">
                    Allow microphone access from the address bar's site settings, then try again.
                  </p>
                )}
                <div className="mt-2 flex flex-wrap gap-2">
                  {micState !== "unsupported" && (
                    <button
                      type="button"
                      onClick={() => void requestMicrophone()}
                      className="rounded-full bg-card px-3 py-1.5 font-black"
                    >
                      Try again
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onUseGuided}
                    className="rounded-full bg-foreground px-3 py-1.5 font-black text-background"
                  >
                    Continue in Guided
                  </button>
                </div>
              </div>
            )}
          </li>

          <li className="rounded-[22px] bg-muted/60 p-4">
            <p className="flex items-center gap-2 text-sm font-black">
              <Volume2 className="size-4" aria-hidden="true" /> 2. Sound
            </p>
            <p className="mt-2 text-xs font-semibold text-muted-foreground">
              Use headphones if you can — it stops the patient hearing themselves.
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={playChime}
                className="clay-button inline-flex items-center gap-2 bg-card px-4 py-2.5 text-xs font-black"
              >
                <Volume2 className="size-4" aria-hidden="true" /> Play test sound
              </button>
              <label className="inline-flex items-center gap-2 text-xs font-black">
                <input
                  type="checkbox"
                  checked={outputConfirmed}
                  onChange={(event) => setOutputConfirmed(event.target.checked)}
                  className="size-4 accent-[var(--pink)]"
                />
                I heard it
              </label>
            </div>
          </li>

          <li className="rounded-[22px] bg-muted/60 p-4">
            <p className="flex items-center gap-2 text-sm font-black">
              <Captions className="size-4" aria-hidden="true" /> 3. Captions
            </p>
            <div className="mt-3 flex items-center justify-between gap-3">
              <label
                htmlFor="voice-captions"
                className="text-xs font-semibold text-muted-foreground"
              >
                Show brief live captions of what's said
              </label>
              <Switch id="voice-captions" checked={captions} onCheckedChange={onCaptionsChange} />
            </div>
          </li>

          <li className="rounded-[22px] bg-muted/60 p-4">
            <p className="text-sm font-black">4. During the consultation</p>
            <ul className="mt-2 space-y-1.5 text-xs font-semibold text-muted-foreground">
              <li className="flex gap-2">
                <Mic className="size-3.5 shrink-0" aria-hidden="true" /> Just speak — the patient
                replies when you pause.
              </li>
              <li className="flex gap-2">
                <MicOff className="size-3.5 shrink-0" aria-hidden="true" /> Mute yourself any time.
              </li>
              <li className="flex gap-2">
                <History className="size-3.5 shrink-0" aria-hidden="true" /> Open the conversation
                history if you need it.
              </li>
              <li className="flex gap-2">
                <PhoneOff className="size-3.5 shrink-0" aria-hidden="true" /> End the consultation
                to meet the examiner.
              </li>
            </ul>
          </li>
        </ol>

        <div className="border-t border-border/60 px-6 py-4 md:px-8">
          <p className="flex gap-2 text-xs font-semibold text-muted-foreground">
            <ShieldCheck className="mt-0.5 size-4 shrink-0 text-mint" aria-hidden="true" />
            Your voice is streamed to our AI provider to play the patient and is not recorded by
            Jua. A text transcript is saved with your attempt so it can be marked.
          </p>
          {compact ? (
            !blocked && (
              <button
                type="button"
                onClick={onUseGuided}
                className="mt-2 min-h-10 rounded-full text-xs font-black text-pink underline-offset-4 hover:underline"
              >
                Use Guided instead
              </button>
            )
          ) : (
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={finish}
                disabled={micState !== "granted"}
                className="clay-button inline-flex items-center gap-2 bg-pink px-6 py-3 text-sm font-black text-primary-foreground disabled:cursor-not-allowed disabled:opacity-50"
              >
                Continue to candidate instructions{" "}
                <ArrowRight className="size-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={onBack}
                className="rounded-full px-3 py-2 text-xs font-black text-muted-foreground hover:text-foreground"
              >
                Back to setup
              </button>
              {!blocked && (
                <button
                  type="button"
                  onClick={onUseGuided}
                  className="rounded-full px-3 py-2 text-xs font-black text-pink underline-offset-4 hover:underline"
                >
                  Use Guided instead
                </button>
              )}
            </div>
          )}
        </div>
      </section>
      {compact && (
        <OsceActionBar>
          <button
            type="button"
            onClick={finish}
            disabled={micState !== "granted"}
            className="osce-bar-button clay-button bg-pink text-primary-foreground"
          >
            Continue to candidate instructions
          </button>
        </OsceActionBar>
      )}
    </main>
  );
}
