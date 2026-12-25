import type { AnalyteId } from "../results/analytes.js";

/*
 * The shared clinical catalogue: what a student can ask about, examine and
 * order. It is the same for every case, so the options on screen say nothing
 * about the diagnosis. Cases file their findings under these entries
 * (`CaseAction.entry`); specialties decide how the entries are arranged.
 */

export type WorkbenchKind = "history" | "examination" | "investigation";

/** Who an entry makes sense for. Outside it, the result is "Not applicable". */
export interface Applicability {
  sex?: "female" | "male";
  minAge?: number;
  maxAge?: number;
}

interface EntryBase {
  /** Dotted, so it can never clash with a case's own action ids (`[a-z0-9_]+`). */
  id: string;
  label: string;
  /** One quiet line under the label: what it covers, or a risk to weigh. */
  detail: string;
  /** Simulated minutes and money. The same in every case. */
  minutes: number;
  cost: number;
  appliesTo?: Applicability;
}

export type HistoryGroupId = "presenting" | "background" | "additional";

export interface HistoryDomain extends EntryBase {
  kind: "history";
  group: HistoryGroupId;
  /**
   * What a complete account covers. A field the case says nothing about is
   * shown as "Not documented", so silence is never mistaken for a negative.
   */
  fields: readonly string[];
}

export type ExamSystemId =
  | "general"
  | "cardiovascular"
  | "respiratory"
  | "abdominal"
  | "neurological"
  | "musculoskeletal"
  | "vascular"
  | "pelvic"
  | "obstetric"
  | "genitourinary"
  | "head_neck"
  | "mental_state"
  | "child";

export interface ExamSystem {
  id: ExamSystemId;
  label: string;
  /** Minutes for every component together (less than one at a time). */
  fullMinutes: number;
}

export interface ExamComponent extends EntryBase {
  kind: "examination";
  system: ExamSystemId;
  /** The normal finding, used when the case has none. May hold live-vital tokens. */
  normal: string;
}

export type InvestigationCategoryId =
  "laboratory" | "imaging" | "cardiac" | "microbiology" | "bedside" | "other";

export interface Investigation extends EntryBase {
  kind: "investigation";
  category: InvestigationCategoryId;
  /** Heading within the category. */
  section: string;
  /** Other names a student might search for. */
  aliases: readonly string[];
  /**
   * How it uses the clock when several tests are ordered together: blood
   * samples share one wait; everything else takes the patient's time in turn.
   */
  run: "bedside" | "blood" | "sequential";
  /** A sensible baseline in almost any acute patient: never counted as low value. */
  routine?: boolean;
  /** Laboratory rows it reports. */
  analytes?: readonly AnalyteId[];
  /** The normal report, for tests read as text. */
  report?: string;
}

export type CatalogueEntry = HistoryDomain | ExamComponent | Investigation;
