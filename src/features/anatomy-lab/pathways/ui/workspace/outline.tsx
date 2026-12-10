import { CheckCircle2, Circle, CircleDot, ListChecks, PanelLeftClose, X } from "lucide-react";
import type { AttemptState } from "../../engine/lifecycle";
import { isStepComplete, stageCounts, type ModuleProgress } from "../../progress/model";
import { STAGE_META, type ModuleDef, type StageKey, type StepDef } from "../../schema";

/** Learning outline for the current stage: step titles, statuses and direct navigation. */
export function Outline({
  module: m,
  stage,
  stepId,
  progress,
  attempts,
  onGo,
  onRecap,
  recapOpen,
  onCollapse,
  onClose,
}: {
  module: ModuleDef;
  stage: StageKey;
  stepId: string | null;
  progress: ModuleProgress | undefined;
  attempts: Record<string, AttemptState>;
  onGo: (stage: StageKey, stepId: string) => void;
  onRecap?: () => void;
  recapOpen: boolean;
  onCollapse?: () => void;
  /** Phones and tablets: the outline is a sheet with a close button. */
  onClose?: (() => void) | undefined;
}) {
  const st = m.stages.find((s) => s.key === stage)!;
  const c = stageCounts(m, progress, stage);
  const groups: { unit: string | null; steps: StepDef[] }[] = [];
  for (const s of st.steps) {
    const unit = s.unit ?? null;
    const last = groups[groups.length - 1];
    if (last && last.unit === unit) last.steps.push(s);
    else groups.push({ unit, steps: [s] });
  }
  return (
    <div className="gw-outline-inner">
      <div className="al-panel-head">
        <span>
          {STAGE_META[stage].label}
          <span className="gw-outline-count">
            {c.done} of {c.total} required done
          </span>
        </span>
        {onCollapse && (
          <button
            type="button"
            className="al-icon-btn sm"
            onClick={onCollapse}
            aria-label="Collapse outline"
          >
            <PanelLeftClose size={17} />
          </button>
        )}
        {onClose && (
          <button
            type="button"
            className="al-icon-btn"
            onClick={onClose}
            aria-label="Close outline"
          >
            <X size={19} />
          </button>
        )}
      </div>
      <nav className="gw-outline-list" aria-label={`${STAGE_META[stage].label} steps`}>
        {groups.map((g, gi) => (
          <div key={gi} className="gw-outline-group">
            {g.unit && <p className="al-eyebrow gw-unit">{g.unit}</p>}
            <ol>
              {g.steps.map((s) => {
                const done = isStepComplete(progress, s.id);
                const a = attempts[s.id];
                const current = s.id === stepId && !recapOpen;
                // Retrieval titles stay neutral until the item has been submitted.
                const title =
                  stage === "test" && !(a && a.attempts > 0)
                    ? (s.neutralTitle ?? s.title)
                    : s.title;
                const Icon = done ? CheckCircle2 : current ? CircleDot : Circle;
                return (
                  <li key={s.id}>
                    <button
                      type="button"
                      className="gw-outline-item"
                      aria-current={current ? "step" : undefined}
                      data-done={done || undefined}
                      onClick={() => onGo(stage, s.id)}
                    >
                      <Icon size={16} aria-hidden className="gw-outline-icon" />
                      <span className="gw-outline-title">{title}</span>
                      <span className="sr-only">{done ? "(completed)" : "(not completed)"}</span>
                      {!s.required && <span className="gw-tag">Optional</span>}
                      {a?.skipped && !done && <span className="gw-tag">Skipped</span>}
                    </button>
                  </li>
                );
              })}
            </ol>
          </div>
        ))}
        {stage === "test" && onRecap && (
          <button
            type="button"
            className="gw-outline-item gw-outline-recap"
            aria-current={recapOpen ? "step" : undefined}
            onClick={onRecap}
          >
            <ListChecks size={16} aria-hidden className="gw-outline-icon" />
            <span className="gw-outline-title">Recap</span>
          </button>
        )}
      </nav>
    </div>
  );
}
