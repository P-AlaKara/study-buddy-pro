import type { ReactNode, RefObject } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronRight,
  Eye,
  Lightbulb,
  RotateCcw,
  SkipForward,
  TriangleAlert,
  Undo2,
} from "lucide-react";
import { RECORDS } from "../../../content/resolve";
import { SECTION_LABELS } from "../../../content/templates";
import { VIEW_LABELS } from "../../../engine/viewer-types";
import {
  canCheck,
  canReveal,
  isResolved,
  type AttemptAction,
  type AttemptState,
} from "../../engine/lifecycle";
import { SUBMITTED, type ActivityDef, type CaseQuestion } from "../../engine/types";
import { currentAttempt, currentQuestion, type ViewPolicy } from "../../session";
import { STAGE_META, type ModuleDef, type StageKey, type StepDef } from "../../schema";
import {
  AssembleView,
  CategorizeView,
  Identify3dView,
  LabelAnchorsView,
  MatchView,
  MultiChoiceView,
  OrderView,
  RegionView,
  SingleChoiceView,
  Unlabel3dView,
  type ViewCtx,
} from "../activities/activity-views";

export interface LessonPanelProps {
  module: ModuleDef;
  stage: StageKey;
  step: StepDef;
  index: number;
  count: number;
  attempt: AttemptState;
  act: (a: AttemptAction) => void;
  policy: ViewPolicy;
  ctx: ViewCtx;
  completed: boolean;
  /** Why the activity can't be done right now (missing geometry, no WebGL…). */
  unavailable: { message: string; retry?: () => void } | null;
  markersOn: boolean;
  setMarkersOn: (v: boolean) => void;
  viewIndex: number;
  setViewIndex: (i: number) => void;
  orientationRef: RefObject<HTMLSpanElement | null>;
  onPrev: (() => void) | null;
  onNext: () => void;
  nextLabel: string;
  onSkip: (() => void) | null;
  onReview: ((stepId: string) => void) | null;
  returnBanner: ReactNode;
  headingRef: RefObject<HTMLHeadingElement | null>;
}

export function LessonPanel(p: LessonPanelProps) {
  const { step, attempt, act, policy, stage } = p;
  const def = step.activity;
  const q = currentQuestion(def, attempt);
  const qa = currentAttempt(def, attempt);
  const objective = p.module.objectives.find((o) => o.id === step.objectiveIds[0]);
  const showContent = !policy.retrieval || policy.resolved;
  const title =
    stage === "test" && !policy.resolved ? (step.neutralTitle ?? step.title) : step.title;
  return (
    <div className="gw-lesson-inner">
      <div className="gw-lesson-scroll">
        {p.returnBanner}
        <p className="al-eyebrow">
          <span className="gw-stage-dot" data-stage={stage} aria-hidden />
          {STAGE_META[stage].label} · Step {p.index + 1} of {p.count}
          {step.unit ? ` · ${step.unit}` : ""}
        </p>
        <h2 className="gw-step-title" ref={p.headingRef} tabIndex={-1}>
          {title}
          {p.completed && (
            <span className="gw-done-tag">
              <CheckCircle2 size={14} aria-hidden /> Completed
            </span>
          )}
        </h2>
        {objective && !policy.retrieval && (
          <p className="gw-objective">
            <strong>Objective:</strong> {objective.text}
          </p>
        )}
        {showContent &&
          step.body?.map((b, i) => (
            <p key={i} className="gw-body">
              {b}
            </p>
          ))}
        {showContent && !!step.facts?.length && (
          <dl className="gw-facts">
            {step.facts.map((f) => (
              <div key={f.label}>
                <dt>{f.label}</dt>
                <dd>{f.text}</dd>
              </div>
            ))}
          </dl>
        )}
        {showContent && step.significance && (
          <p className="gw-significance">
            <strong>Why it matters.</strong> {step.significance}
          </p>
        )}
        {showContent &&
          step.deepDives?.map((dd) => {
            const r = RECORDS.get(dd.structureId);
            if (!r) return null;
            const sections = dd.sections.filter((s) => r.facts?.[s]);
            if (!sections.length) return null;
            return (
              <details key={dd.structureId} className="gw-deep">
                <summary>
                  <ChevronRight size={15} aria-hidden className="gw-deep-chev" /> More about{" "}
                  {r.name}
                </summary>
                <dl>
                  {sections.map((s) => {
                    const f = r.facts![s]!;
                    return (
                      <div key={s}>
                        <dt>{SECTION_LABELS[s]}</dt>
                        <dd>
                          {f.text && <p>{f.text}</p>}
                          {f.items && (
                            <ul>
                              {f.items.map((it) => (
                                <li key={it}>{it}</li>
                              ))}
                            </ul>
                          )}
                        </dd>
                      </div>
                    );
                  })}
                </dl>
              </details>
            );
          })}

        <section className="gw-activity" aria-label="Activity">
          {def.template === "clinical_case_chain" && (
            <div className="gw-case">
              <p className="al-eyebrow">Clinical anatomy case</p>
              <h3>{def.case.title}</h3>
              <p>{def.case.context}</p>
              <ul>
                {def.case.findings.map((f) => (
                  <li key={f}>{f}</li>
                ))}
              </ul>
              <ol className="gw-case-progress" aria-label="Questions">
                {def.questions.map((x, i) => (
                  <li
                    key={x.id}
                    aria-current={i === attempt.part ? "step" : undefined}
                    data-done={isResolved(def.completion, attempt.parts[i]!) || undefined}
                  >
                    <span className="sr-only">
                      Question {i + 1}
                      {isResolved(def.completion, attempt.parts[i]!) ? " (answered)" : ""}
                    </span>
                  </li>
                ))}
              </ol>
              <p className="gw-case-count">
                Question {attempt.part + 1} of {def.questions.length}
              </p>
            </div>
          )}
          <p className="gw-prompt">{q.prompt}</p>
          {p.unavailable ? (
            <div className="gw-callout warn" role="alert">
              <TriangleAlert size={16} aria-hidden />
              <div>
                <p>{p.unavailable.message}</p>
                <p className="gw-muted">
                  This step can't be completed until it works, so it stays open in your outline. You
                  can skip it and come back.
                </p>
                {p.unavailable.retry && (
                  <button type="button" className="al-action" onClick={p.unavailable.retry}>
                    <RotateCcw size={14} /> Try again
                  </button>
                )}
              </div>
            </div>
          ) : (
            <ActivityBody {...p} q={q} qa={qa} />
          )}
          <Feedback
            def={def}
            q={q}
            qa={qa}
            attempt={attempt}
            policy={policy}
            step={step}
            onReview={p.onReview}
          />
        </section>
      </div>
      <Tray {...p} q={q} qa={qa} />
    </div>
  );
}

function ActivityBody(p: LessonPanelProps & { q: ActivityDef | CaseQuestion; qa: AttemptState }) {
  const { attempt, act, ctx, q, qa } = p;
  const locked = ctx.locked;
  const vctx = {
    ...ctx,
    locked:
      locked ||
      qa.phase === "correct" ||
      qa.phase === "revealed" ||
      (q.completion === "submitted" && qa.attempts > 0),
  };
  switch (q.template) {
    case "single_choice":
      return <SingleChoiceView def={q} attempt={qa} act={act} ctx={vctx} />;
    case "multi_choice":
      return <MultiChoiceView def={q} attempt={qa} act={act} ctx={vctx} />;
    case "identify_3d":
      return (
        <Identify3dView
          def={q}
          attempt={qa}
          act={act}
          ctx={vctx}
          markersOn={p.markersOn}
          setMarkersOn={p.setMarkersOn}
        />
      );
    case "unlabel_3d":
      return (
        <Unlabel3dView
          def={q}
          attempt={qa}
          act={act}
          ctx={vctx}
          onSubmit={() => act({ type: "check" })}
        />
      );
    case "identify_image_region":
      return <RegionView attempt={qa} />;
    case "match_pairs":
      return <MatchView def={q} attempt={qa} act={act} ctx={vctx} />;
    case "categorize_items":
      return <CategorizeView def={q} attempt={qa} act={act} ctx={vctx} />;
    case "order_items":
      return <OrderView def={q} attempt={qa} act={act} ctx={vctx} />;
    case "label_anchors":
      return <LabelAnchorsView def={q} attempt={qa} act={act} ctx={vctx} />;
    case "assemble_scene":
      return <AssembleView def={q} attempt={qa} act={act} ctx={vctx} />;
    case "orientation_challenge":
      return (
        <div className="gw-orientation">
          <p className="gw-pick-status">
            Drag the model, use the arrow keys on it, or the Views menu.{" "}
            {qa.phase === "answering" && (
              <>
                Current view: <span ref={p.orientationRef}>—</span>
              </>
            )}
          </p>
          {qa.phase === "revealed" && (
            <p className="gw-solution-line">
              <Eye size={14} aria-hidden /> The target is the {VIEW_LABELS[q.target].toLowerCase()}{" "}
              view of the model — camera on the subject's{" "}
              {q.target === "left-lateral"
                ? "left"
                : q.target === "right-lateral"
                  ? "right"
                  : q.target}{" "}
              side.
            </p>
          )}
        </div>
      );
    case "guided_camera_step":
      return (
        <div className="gw-stops">
          <ol>
            {q.stops.map((s, i) => (
              <li key={s.id}>
                <button
                  type="button"
                  className="gw-stop"
                  aria-current={p.viewIndex === i ? "step" : undefined}
                  onClick={() => p.setViewIndex(i)}
                >
                  <span className="gw-stop-n">
                    {attempt.visited.includes(s.id) ? (
                      <Check size={13} strokeWidth={3} aria-hidden />
                    ) : (
                      i + 1
                    )}
                  </span>
                  <span>
                    <strong>{s.title}</strong>
                    {p.viewIndex === i && <span className="gw-stop-text">{s.text}</span>}
                  </span>
                </button>
              </li>
            ))}
          </ol>
          {p.viewIndex < q.stops.length - 1 && (
            <button
              type="button"
              className="al-action primary"
              onClick={() => p.setViewIndex(p.viewIndex + 1)}
            >
              Next stop: {q.stops[p.viewIndex + 1]!.title} <ArrowRight size={15} />
            </button>
          )}
        </div>
      );
    case "guided_reveal": {
      const next = q.layers[attempt.revealed];
      return (
        <div className="gw-stops">
          <ol>
            {q.layers.slice(0, attempt.revealed).map((l, i) => (
              <li key={l.id}>
                <button
                  type="button"
                  className="gw-stop"
                  aria-current={p.viewIndex === i ? "step" : undefined}
                  onClick={() => p.setViewIndex(i)}
                >
                  <span className="gw-stop-n">{i + 1}</span>
                  <span>
                    <strong>{l.label}</strong>
                    {p.viewIndex === i && <span className="gw-stop-text">{l.text}</span>}
                  </span>
                </button>
              </li>
            ))}
          </ol>
          {next ? (
            <button
              type="button"
              className="al-action primary"
              disabled={locked}
              onClick={() => {
                act({ type: "revealLayer" });
                p.setViewIndex(attempt.revealed);
              }}
            >
              <Eye size={15} /> Reveal {attempt.revealed === 0 ? "" : "next: "}
              {next.label}
            </button>
          ) : (
            <p className="gw-muted">All layers revealed. Select any layer to see it again.</p>
          )}
        </div>
      );
    }
    default:
      return null;
  }
}

function Feedback({
  q,
  qa,
  attempt,
  policy,
  step,
  onReview,
  def,
}: {
  def: ActivityDef;
  q: ActivityDef | CaseQuestion;
  qa: AttemptState;
  attempt: AttemptState;
  policy: ViewPolicy;
  step: StepDef;
  onReview: ((stepId: string) => void) | null;
}) {
  const hints = (q.hints ?? []).slice(0, qa.hintsShown);
  const checked = qa.result && qa.phase !== "answering";
  const solved = qa.phase === "correct" || qa.phase === "revealed";
  const explanation =
    solved || (q.completion === "submitted" && qa.attempts > 0) ? q.explanation : undefined;
  return (
    <div aria-live="polite" className="gw-feedback-wrap">
      {!policy.retrieval &&
        hints.map((h, i) => (
          <p key={i} className="gw-callout hint">
            <Lightbulb size={15} aria-hidden />{" "}
            <span>
              <strong>Hint {i + 1}.</strong> {h}
            </span>
          </p>
        ))}
      {checked && qa.result && (
        <div className={`gw-callout ${qa.result.correct ? "ok" : "warn"}`}>
          {qa.result.correct ? (
            <CheckCircle2 size={16} aria-hidden />
          ) : (
            <TriangleAlert size={16} aria-hidden />
          )}
          <div>
            <p className="gw-callout-title">
              {qa.result.correct
                ? "Correct."
                : q.completion === "submitted"
                  ? "Not this time — the correct answer is shown."
                  : "Not quite yet."}
              {qa.result.total && !qa.result.correct
                ? ` ${qa.result.correctCount} of ${qa.result.total} right.`
                : ""}
            </p>
            {qa.result.messages.map((m) => (
              <p key={m}>{m}</p>
            ))}
            {!qa.result.correct && q.completion !== "submitted" && (
              <p className="gw-muted">
                Change your answer to try again
                {canRevealHint(q, qa) ? ", or show the solution." : "."}
              </p>
            )}
          </div>
        </div>
      )}
      {qa.phase === "revealed" && q.template !== "orientation_challenge" && (
        <p className="gw-callout">
          <Eye size={15} aria-hidden />{" "}
          <span>Solution shown. Take a moment to compare it with your answer.</span>
        </p>
      )}
      {explanation && (
        <p className="gw-explanation">
          <strong>Explanation.</strong> {explanation}
        </p>
      )}
      {def.template === "clinical_case_chain" && attempt.complete && def.explanation && (
        <p className="gw-explanation">
          <strong>Case summary.</strong> {def.explanation}
        </p>
      )}
      {policy.retrieval && qa.attempts > 0 && step.reviewStepId && onReview && (
        <button type="button" className="al-link-btn" onClick={() => onReview(step.reviewStepId!)}>
          <BookOpen size={14} /> Review the lesson
        </button>
      )}
    </div>
  );
}

const canRevealHint = (q: ActivityDef | CaseQuestion, qa: AttemptState) =>
  qa.attempts >= (q.solutionAfter ?? 1);

function Tray(p: LessonPanelProps & { q: ActivityDef | CaseQuestion; qa: AttemptState }) {
  const { attempt, act, q, qa, policy } = p;
  const def = p.step.activity;
  const submitted = SUBMITTED.has(q.template);
  const hintsLeft = (q.hints?.length ?? 0) - qa.hintsShown;
  const isCase = def.template === "clinical_case_chain";
  const partResolved = isCase && isResolved(def.completion, qa);
  const lastPart = isCase && attempt.part >= def.questions.length - 1;
  const locked = !!p.unavailable;
  return (
    <div className="gw-tray" role="group" aria-label="Activity controls">
      <div className="gw-tray-main">
        {policy.hints && hintsLeft > 0 && !locked && (
          <button type="button" className="al-action" onClick={() => act({ type: "hint" })}>
            <Lightbulb size={15} /> Hint {qa.hintsShown + 1} of {q.hints!.length}
          </button>
        )}
        {canReveal(def, attempt) && !locked && (
          <button type="button" className="al-action" onClick={() => act({ type: "reveal" })}>
            <Eye size={15} /> Show solution
          </button>
        )}
        {q.template === "orientation_challenge" &&
          qa.phase === "answering" &&
          qa.hintsShown >= (q.hints?.length ?? 0) &&
          !locked && (
            <button type="button" className="al-action" onClick={() => act({ type: "reveal" })}>
              <Eye size={15} /> Show me
            </button>
          )}
        {submitted && qa.phase === "incorrect" && q.completion !== "submitted" && (
          <button type="button" className="al-action" onClick={() => act({ type: "retry" })}>
            <Undo2 size={15} /> Try again
          </button>
        )}
        {submitted &&
          !(isCase ? partResolved : isResolved(def.completion, qa)) &&
          qa.phase !== "incorrect" && (
            <button
              type="button"
              className="al-action primary"
              disabled={locked || !canCheck(def, attempt)}
              onClick={() => act({ type: "check" })}
            >
              <Check size={15} /> {policy.retrieval ? "Submit" : "Check"}
            </button>
          )}
        {isCase && partResolved && !lastPart && (
          <button
            type="button"
            className="al-action primary"
            onClick={() => act({ type: "nextPart" })}
          >
            Next question <ArrowRight size={15} />
          </button>
        )}
        {(def.template === "confirm" || def.template === "guided_camera_step") &&
          !attempt.complete && <ConfirmButton {...p} />}
      </div>
      <div className="gw-tray-nav">
        <button
          type="button"
          className="al-action"
          disabled={!p.onPrev}
          onClick={() => p.onPrev?.()}
          aria-label="Previous step"
        >
          <ArrowLeft size={15} /> <span className="gw-tray-label">Previous</span>
        </button>
        {p.onSkip && (
          <button type="button" className="al-action" onClick={p.onSkip}>
            <SkipForward size={15} /> Skip for now
          </button>
        )}
        <button
          type="button"
          className={`al-action ${p.completed ? "primary" : ""}`}
          onClick={p.onNext}
        >
          {p.nextLabel} <ArrowRight size={15} />
        </button>
      </div>
    </div>
  );
}

function ConfirmButton(p: LessonPanelProps) {
  const def = p.step.activity;
  const ready =
    def.template !== "guided_camera_step" ||
    def.stops.every((s) => p.attempt.visited.includes(s.id));
  const label =
    def.template === "confirm" || def.template === "guided_camera_step"
      ? (def.confirmLabel ?? "Done")
      : "Done";
  return (
    <button
      type="button"
      className="al-action primary"
      disabled={!ready || !!p.unavailable}
      title={ready ? undefined : "Visit every camera stop first"}
      onClick={() => p.act({ type: "confirm" })}
    >
      <Check size={15} /> {label}
    </button>
  );
}
