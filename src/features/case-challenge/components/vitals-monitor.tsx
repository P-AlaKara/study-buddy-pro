import { type ComponentType, type CSSProperties } from "react";
import {
  Activity,
  ArrowDown,
  ArrowUp,
  Droplet,
  HeartPulse,
  OctagonAlert,
  Thermometer,
  TriangleAlert,
  Wind,
} from "lucide-react";
import { formatBloodPressure, type GameState, type RuntimeVitals } from "../engine.js";
import type { StabilityAssessment, VitalDirection, VitalSeverity } from "../stability.js";
import type { StabilityView } from "./use-stability-alert.js";
import type { VitalKey, VitalsFeed } from "./use-vitals-feed.js";
import { VitalTrace, type TraceKind } from "./vital-trace.js";

/* Monitor palette (on the smoky #49445F tiles). Amber marks an abnormal
   reading and coral a dangerous one, whatever the vital's own trace colour. */
const AMBER = "#ffc928";
const LAVENDER = "#c68bfa";
const CYAN = "#53d9f0";
const GREEN = "#4ade80";
const TEAL = "#2dd4bf";
const CORAL = "#ff7185";
const WHITE = "#f7f5ff";

type VitalState = VitalSeverity;

interface TileTrace {
  kind: TraceKind;
  rate?: number;
  readings?: readonly number[];
  minSpan?: number;
  sweepSeconds: number;
}

interface VitalTile {
  key: VitalKey;
  label: string;
  /** Monitor abbreviation shown on the tile; `label` is for screen readers. */
  short: string;
  value: string;
  unit: string;
  icon: ComponentType<{ className?: string }>;
  /** Trace + icon colour; constant per vital so each stays recognisable. */
  accent: string;
  /** Colour of the number itself (coral once the reading is dangerous). */
  valueColor: string;
  state: VitalState;
  /** Which side of normal an abnormal reading is on. */
  direction: VitalDirection | null;
  trace: TileTrace;
  wide?: boolean;
}

/**
 * Severity comes from the case-aware stability assessment, so a reading can
 * be red because of what is happening to this patient (an untreated
 * deterioration driving it) and not only because it crossed a fixed line.
 */
function buildTiles(
  vitals: RuntimeVitals,
  assessment: StabilityAssessment,
  feed: VitalsFeed,
): VitalTile[] {
  const { hr, rr, spo2, temp } = vitals;
  const hrState = assessment.vitals.hr.severity;
  const bpState = assessment.vitals.bp.severity;
  const rrState = assessment.vitals.rr.severity;
  const spo2State = assessment.vitals.spo2.severity;
  const tempState = assessment.vitals.temp.severity;
  const coralIfCritical = (state: VitalState, color: string) =>
    state === "critical" ? CORAL : color;

  return [
    {
      key: "hr",
      label: "Heart rate",
      short: "HR",
      value: String(hr),
      unit: "bpm",
      icon: HeartPulse,
      accent: AMBER,
      valueColor: coralIfCritical(hrState, AMBER),
      state: hrState,
      direction: assessment.vitals.hr.direction,
      trace: { kind: "ecg", rate: hr, sweepSeconds: 2 },
    },
    {
      key: "bp",
      label: "Blood pressure",
      short: "BP",
      value: formatBloodPressure(vitals),
      unit: "mmHg",
      icon: Activity,
      accent: LAVENDER,
      valueColor: coralIfCritical(bpState, WHITE),
      state: bpState,
      direction: assessment.vitals.bp.direction,
      // Non-invasive BP is intermittent: a slow trend, not an arterial line.
      trace: { kind: "trend", readings: feed.systolicTrend, minSpan: 24, sweepSeconds: 9 },
    },
    {
      key: "rr",
      label: "Respiratory rate",
      short: "RR",
      value: String(rr),
      unit: "/min",
      icon: Wind,
      accent: CYAN,
      valueColor: coralIfCritical(rrState, CYAN),
      state: rrState,
      direction: assessment.vitals.rr.direction,
      trace: { kind: "resp", rate: rr, sweepSeconds: 9 },
    },
    {
      key: "spo2",
      label: "Oxygen saturation",
      short: "SpO₂",
      value: String(spo2),
      unit: "%",
      icon: Droplet,
      accent: GREEN,
      // Desaturation turns the number amber, then coral once it is dangerous.
      valueColor: spo2State === "normal" ? GREEN : spo2State === "warning" ? AMBER : CORAL,
      state: spo2State,
      direction: assessment.vitals.spo2.direction,
      // Same rate as the ECG; a slightly slower sweep keeps the pulses rounded.
      trace: { kind: "pleth", rate: hr, sweepSeconds: 2.6 },
    },
    {
      key: "temp",
      label: "Temperature",
      short: "Temp",
      value: temp.toFixed(1),
      unit: "°C",
      icon: Thermometer,
      accent: TEAL,
      valueColor: coralIfCritical(tempState, WHITE),
      state: tempState,
      direction: assessment.vitals.temp.direction,
      trace: { kind: "trend", readings: feed.tempTrend, minSpan: 1.2, sweepSeconds: 0 },
      wide: true,
    },
  ];
}

const LEVEL_STATUS = {
  concerning: { label: "Needs attention", icon: TriangleAlert },
  critical: { label: "Patient unstable", icon: OctagonAlert },
} as const;

/**
 * Bedside-monitor vitals for the case panel: HR / BP / RR / SpO₂ in a 2 × 2
 * grid with temperature full-width beneath. Each tile carries a live trace
 * (ECG, BP trend, respiration, pleth, temperature trend) driven by the
 * engine's readings; a reading that changes glows briefly. An abnormal reading
 * gets an amber outline and a HIGH / LOW flag; a dangerous one turns coral
 * with a filled flag.
 *
 * The monitor as a whole follows the patient's stability: unchanged while
 * stable; a "Needs attention" row and a faint amber ring when concerning; a
 * "Patient unstable" row and a slowly breathing coral ring when critical,
 * which ripples a few times when the patient first becomes unstable or gets
 * worse. Words and shapes (triangle / octagon, outlined / filled flags) carry
 * the meaning as well as colour; reduced motion keeps every state, still.
 */
export function VitalsMonitor({
  game,
  feed,
  stability,
  announce = false,
  layout = "panel",
  className = "",
}: {
  game: GameState;
  feed: VitalsFeed;
  stability: Pick<StabilityView, "assessment" | "cue">;
  /** Give this instance the polite live region (one per visible layout). */
  announce?: boolean;
  /**
   * `panel`: the desktop case panel's 2 × 2 grid with temperature beneath.
   * `strip`: one row of five narrow tiles for the phone / tablet stage, with
   * the same monitor faces, traces and alert states and HI / LO flags.
   */
  layout?: "panel" | "strip";
  className?: string;
}) {
  const { assessment, cue } = stability;
  const tiles = buildTiles(game.vitals, assessment, feed);
  const status = assessment.level === "stable" ? null : LEVEL_STATUS[assessment.level];
  const StatusIcon = status?.icon;
  return (
    <div
      className={`case-vitals-grid ${className}`}
      role="group"
      aria-label="Patient vital signs"
      data-tour="vitals"
      data-level={assessment.level}
      data-layout={layout}
    >
      {status && StatusIcon && (
        <>
          <p
            // Remounted per cue so a new alarm replays the highlight.
            key={cue ?? "steady"}
            className="case-vitals-status"
            data-cue={cue !== null ? "" : undefined}
          >
            <StatusIcon className="size-3.5 shrink-0" aria-hidden="true" />
            {status.label}
          </p>
          <span className="case-vitals-ring" aria-hidden="true" />
        </>
      )}
      {cue !== null && assessment.level === "critical" && (
        <span key={cue} className="case-vitals-alarm" aria-hidden="true" />
      )}
      {tiles.map((tile) => {
        const Icon = tile.icon;
        const change = feed.changes[tile.key];
        const alertColor = tile.state === "critical" ? CORAL : AMBER;
        return (
          <div
            key={tile.key}
            className="case-vital"
            data-vital={tile.key}
            data-state={tile.state}
            data-wide={tile.wide ? "" : undefined}
            data-flash={change}
            style={
              {
                "--vital-accent": tile.accent,
                "--vital-alert": alertColor,
              } as CSSProperties
            }
          >
            <p className="case-vital-label">
              <span style={{ color: tile.accent }}>
                <Icon className="size-3.5" />
              </span>
              <span aria-hidden="true">{tile.short}</span>
              <span className="sr-only">{tile.label}</span>
              {change && (
                <span className="case-vital-delta" style={{ color: tile.valueColor }}>
                  {change === "up" ? (
                    <ArrowUp className="size-3" aria-label="rising" />
                  ) : (
                    <ArrowDown className="size-3" aria-label="falling" />
                  )}
                </span>
              )}
              {tile.state !== "normal" && tile.direction && (
                <span className="case-vital-flag" data-severity={tile.state}>
                  <span className="case-vital-flag-long" aria-hidden="true">
                    {tile.direction}
                  </span>
                  {/* Bedside-monitor shorthand for the narrow strip tiles. */}
                  <span className="case-vital-flag-short" aria-hidden="true">
                    {tile.direction === "high" ? "hi" : "lo"}
                  </span>
                  <span className="sr-only">
                    {tile.state === "critical" ? `critically ${tile.direction}` : tile.direction}
                  </span>
                </span>
              )}
            </p>
            <p className="case-vital-value" style={{ color: tile.valueColor }}>
              {tile.value}
              <span className="case-vital-unit">{tile.unit}</span>
            </p>
            <VitalTrace
              className="case-vital-trace"
              color={tile.accent}
              kind={tile.trace.kind}
              rate={tile.trace.rate}
              readings={tile.trace.readings}
              minSpan={tile.trace.minSpan}
              sweepSeconds={tile.trace.sweepSeconds}
            />
          </div>
        );
      })}
      {announce && (
        <p className="sr-only" aria-live="polite">
          {feed.announcement}
        </p>
      )}
    </div>
  );
}
