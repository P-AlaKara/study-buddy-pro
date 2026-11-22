// The scenario catalog: every station across the five OSCE station types.
// Station content lives in ./stations and is independent of any UI component.
import type { OsceInteractionFormat, OsceStation, OsceStationType } from "./schema.js";
import { OSCE_STATIONS } from "./stations/index.js";
import { OSCE_TASK_STATIONS } from "./stations/tasks/index.js";
import type { OsceTaskStation } from "./task-schema.js";

export type AnyOsceStation = OsceStation | OsceTaskStation;

export const OSCE_SCENARIOS: readonly AnyOsceStation[] = [...OSCE_STATIONS, ...OSCE_TASK_STATIONS];

export function findOsceStation(id: string): AnyOsceStation | undefined {
  return OSCE_SCENARIOS.find((station) => station.id === id);
}

export function scenariosOfType(type: OsceStationType): AnyOsceStation[] {
  return OSCE_SCENARIOS.filter((station) => station.type === type);
}

export function isConversationStation(station: AnyOsceStation): station is OsceStation {
  return station.kind === "conversation";
}

/** Live voice is offered for History Taking and Communication & Counselling only. */
export function supportedFormats(station: AnyOsceStation): OsceInteractionFormat[] {
  return station.kind === "conversation"
    ? ["guided", "free_form", "voice"]
    : ["guided", "free_form"];
}

export interface StationTiming {
  readingSeconds: number;
  taskSeconds: number;
  vivaSeconds: number;
  /** Task + viva (reading time is separate). */
  totalSeconds: number;
}

export function stationTiming(station: AnyOsceStation): StationTiming {
  const taskSeconds = station.kind === "conversation" ? station.clockSeconds : station.taskSeconds;
  return {
    readingSeconds: station.readingSeconds,
    taskSeconds,
    vivaSeconds: station.vivaSeconds,
    totalSeconds: taskSeconds + station.vivaSeconds,
  };
}

export function formatMinutes(seconds: number): string {
  const minutes = seconds / 60;
  return Number.isInteger(minutes) ? `${minutes} min` : `${minutes.toFixed(1)} min`;
}

/** Library specialty filter values for a station type. */
export function specialtiesOf(type: OsceStationType): string[] {
  return [...new Set(scenariosOfType(type).map((station) => station.scenario.specialty))].sort();
}
