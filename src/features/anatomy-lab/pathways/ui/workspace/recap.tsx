import { ArrowRight, BookOpen, RotateCcw, Undo2 } from "lucide-react";
import type { AttemptState } from "../../engine/lifecycle";
import { currentAttempt } from "../../session";
import type { ModuleDef, StageKey, StepDef } from "../../schema";

/**
 * End of Test Yourself. Built only from this session's attempts — nothing here is saved, and no
 * percentage or mastery figure is shown.
 */
export function TestRecap({
  module: m,
  attempts,
  onRetryMissed,
  onReview,
  onRedo,
  onBackToPathway,
  nextModuleTitle,
  onNextModule,
}: {
  module: ModuleDef;
  attempts: Record<string, AttemptState>;
  onRetryMissed: (ids: string[]) => void;
  onReview: (stage: StageKey, stepId: string) => void;
  onRedo: () => void;
  onBackToPathway: () => void;
  nextModuleTitle?: string;
  onNextModule?: () => void;
}) {
  const steps = m.stages.find((s) => s.key === "test")!.steps;
  const attempted = steps.filter((s) => (attempts[s.id]?.attempts ?? 0) > 0);
  const firstRight = attempted.filter((s) => {
    const a = attempts[s.id]!;
    return currentAttempt(s.activity, a).firstAttemptCorrect ?? a.firstAttemptCorrect;
  });
  const missed = attempted.filter((s) => !firstRight.includes(s));
  const concepts = new Map<string, StepDef[]>();
  for (const s of missed) {
    const k = s.concept ?? s.title;
    concepts.set(k, [...(concepts.get(k) ?? []), s]);
  }
  const lessonTitle = (id: string) =>
    m.stages.flatMap((s) => s.steps).find((s) => s.id === id)?.title ?? "the lesson";
  const stageOf = (id: string) => m.stages.find((s) => s.steps.some((x) => x.id === id))!.key;
  return (
    <section className="gw-recap" aria-labelledby="recap-h">
      <p className="al-eyebrow">Test Yourself · Recap</p>
      <h2 id="recap-h" className="gw-step-title">
        How it went
      </h2>
      <dl className="gw-recap-stats">
        <div>
          <dt>Items attempted</dt>
          <dd>
            {attempted.length} of {steps.length}
          </dd>
        </div>
        <div>
          <dt>Right first time</dt>
          <dd>
            {firstRight.length} of {attempted.length}
          </dd>
        </div>
      </dl>
      <p className="gw-muted">This recap is for you only. It isn't saved or scored.</p>

      {missed.length > 0 ? (
        <>
          <h3 className="gw-sub">Concepts to revisit</h3>
          <ul className="gw-recap-list">
            {[...concepts.entries()].map(([concept, items]) => {
              const review = items[0]!.reviewStepId;
              return (
                <li key={concept}>
                  <span>{concept}</span>
                  {review && (
                    <button
                      type="button"
                      className="al-link-btn"
                      onClick={() => onReview(stageOf(review), review)}
                    >
                      <BookOpen size={14} /> Review: {lessonTitle(review)}
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </>
      ) : attempted.length ? (
        <p className="gw-callout ok">Every attempted item was right first time.</p>
      ) : (
        <p className="gw-callout">You haven't attempted any items yet.</p>
      )}

      <div className="gw-recap-actions">
        {missed.length > 0 && (
          <button
            type="button"
            className="al-action primary"
            onClick={() => onRetryMissed(missed.map((s) => s.id))}
          >
            <RotateCcw size={15} /> Retry missed items
          </button>
        )}
        {missed[0]?.reviewStepId && (
          <button
            type="button"
            className="al-action"
            onClick={() => onReview(stageOf(missed[0]!.reviewStepId!), missed[0]!.reviewStepId!)}
          >
            <BookOpen size={15} /> Review lessons
          </button>
        )}
        <button type="button" className="al-action" onClick={onRedo}>
          <Undo2 size={15} /> Redo Test Yourself
        </button>
        {nextModuleTitle && onNextModule && (
          <button type="button" className="al-action" onClick={onNextModule}>
            Next module: {nextModuleTitle} <ArrowRight size={15} />
          </button>
        )}
        <button type="button" className="al-action" onClick={onBackToPathway}>
          Back to pathway <ArrowRight size={15} />
        </button>
      </div>
    </section>
  );
}
