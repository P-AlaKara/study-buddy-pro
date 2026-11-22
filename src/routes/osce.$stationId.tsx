import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { z } from "zod";
import { findOsceStation, supportedFormats, type AnyOsceStation } from "@/features/osce/catalog";
import { ConversationRunner } from "@/features/osce/components/conversation-runner";
import { StationSetup } from "@/features/osce/components/station-setup";
import { TaskRunner } from "@/features/osce/components/task-runner";
import { loadOsceProgress, recommendedOsceMode } from "@/features/osce/progress";
import { clearRun, readRun } from "@/features/osce/run-storage";
import {
  OSCE_INTERACTION_FORMATS,
  OSCE_MODES,
  type OsceInteractionFormat,
  type OsceMode,
} from "@/features/osce/schema";
import { VoiceCheck } from "@/features/osce/voice/voice-check";

export const Route = createFileRoute("/osce/$stationId")({
  validateSearch: z.object({
    mode: z.enum(OSCE_MODES).optional().catch(undefined),
    format: z.enum(OSCE_INTERACTION_FORMATS).optional().catch(undefined),
  }),
  head: () => ({
    meta: [
      { title: "OSCE station | Medley" },
      {
        name: "description",
        content:
          "Read the door note, perform a timed OSCE station, meet the examiner and review your marks.",
      },
    ],
  }),
  component: OsceStationRoute,
});

function OsceStationRoute() {
  const { stationId } = Route.useParams();
  const station = findOsceStation(stationId);
  if (station) return <StationExperience key={station.id} station={station} />;

  return (
    <section className="clay-card mx-auto max-w-xl bg-yellow-soft p-6 text-center">
      <h1 className="text-2xl font-black">Station not found</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        This OSCE station is not in the current bank.
      </p>
      <Link
        to="/osce"
        className="clay-button mt-5 inline-flex bg-pink px-5 py-2.5 text-sm font-extrabold text-primary-foreground"
      >
        Back to OSCE
      </Link>
    </section>
  );
}

type Stage = "loading" | "setup" | "voice_check" | "run";

function StationExperience({ station }: { station: AnyOsceStation }) {
  const search = Route.useSearch();
  const formats = supportedFormats(station);
  const [stage, setStage] = useState<Stage>("loading");
  const [mode, setMode] = useState<OsceMode>(search.mode ?? "learn");
  const [format, setFormat] = useState<OsceInteractionFormat>(
    search.format && formats.includes(search.format) ? search.format : "guided",
  );
  const [captions, setCaptions] = useState(true);
  const [runKey, setRunKey] = useState(0);

  // Resume an attempt in progress (after a reload); otherwise show setup.
  useEffect(() => {
    const run = readRun(station.id);
    if (run && formats.includes(run.format)) {
      setMode(run.mode);
      setFormat(run.format);
      setStage("run");
      return;
    }
    if (run) clearRun(station.id);
    if (!search.mode) {
      setMode(recommendedOsceMode(loadOsceProgress().stations[station.id]));
    }
    setStage("setup");
    // Only on first mount for this station.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [station.id]);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [stage, runKey]);

  if (stage === "loading") return null;

  if (stage === "setup") {
    return (
      <StationSetup
        station={station}
        mode={mode}
        format={format}
        onModeChange={setMode}
        onFormatChange={setFormat}
        onStart={() => setStage(format === "voice" ? "voice_check" : "run")}
      />
    );
  }

  if (stage === "voice_check" && station.kind === "conversation") {
    return (
      <VoiceCheck
        patientName={station.patient.name}
        captions={captions}
        onCaptionsChange={setCaptions}
        onReady={() => setStage("run")}
        onUseGuided={() => {
          setFormat("guided");
          setStage("run");
        }}
        onBack={() => setStage("setup")}
      />
    );
  }

  const restart = () => setRunKey((value) => value + 1);
  if (station.kind === "conversation") {
    return (
      <ConversationRunner
        key={`${runKey}:${mode}:${format}`}
        station={station}
        mode={mode}
        format={format}
        captionsDefault={captions}
        onRestart={restart}
      />
    );
  }
  return (
    <TaskRunner
      key={`${runKey}:${mode}:${format}`}
      station={station}
      mode={mode}
      format={format === "free_form" ? "free_form" : "guided"}
      onRestart={restart}
    />
  );
}
