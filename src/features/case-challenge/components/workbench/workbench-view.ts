import type { WorkbenchLayout } from "../../workbench-layout.js";

/**
 * Where the student is in the workbenches. It lives with the encounter screen,
 * so closing the panel or switching to another workbench loses nothing.
 */
export interface WorkbenchView {
  /** Open body system (Examinations). Null = the first. */
  systemId: string | null;
  /** Open category (Investigations). Null = the first. */
  categoryId: string | null;
  query: string;
  /** Tests ticked but not yet ordered. */
  selected: readonly string[];
}

export const INITIAL_WORKBENCH_VIEW: WorkbenchView = {
  systemId: null,
  categoryId: null,
  query: "",
  selected: [],
};

export interface WorkbenchProps {
  layout: WorkbenchLayout;
  view: WorkbenchView;
  onView: (change: Partial<WorkbenchView>) => void;
  /** Ids of choices already made. */
  done: ReadonlySet<string>;
  /** A choice is still being answered, or the encounter is not open. */
  busy: boolean;
  onPerform: (ids: readonly string[]) => void;
}

export const minutesLabel = (minutes: number) => `${minutes} min`;
