// Active Data Interpretation, Clinical Reasoning and Handover stations: the
// clinical material is the focus, with structured task sections beneath.
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronLeft,
  CircleCheck,
  ClipboardCheck,
  ClipboardList,
  FileStack,
  Lightbulb,
  NotebookPen,
  X,
} from "lucide-react";
import { DrAmbrose } from "@/features/case-challenge/components/dr-ambrose";
import { PatientAvatar } from "@/features/case-challenge/components/patient-avatar";
import { Textarea } from "@/components/ui/textarea";
import { useCompactLayout } from "@/hooks/use-compact-layout";
import type { OsceMode } from "../schema.js";
import {
  guidedItemFraction,
  MAX_SECTION_TEXT,
  MAX_TASK_HINTS,
  touchedTaskSections,
  type TaskState,
} from "../task-engine.js";
import type { OsceTaskStation, TaskRubricItem } from "../task-schema.js";
import { useOsceTourPage } from "../tour/osce-tour.js";
import { BarButton, LiveStation, LiveTopRow, StationTools } from "./compact-chrome.js";
import { HintButton, HintPanel, useHintRequest, type HintOutcome } from "./hint-button.js";
import { MaterialsPanel } from "./materials-panel.js";
import { TipsSheetContent } from "./room-parts.js";
import {
  FinishButton,
  MeetExaminerBar,
  ProgressChecklist,
  ScratchNotes,
  SpeechBubble,
  StationHeader,
  StationRules,
  StationTimer,
} from "./station-chrome.js";

export function TaskStationRoom({
  station,
  state,
  mode,
  onOpenSection,
  onAnswer,
  onSaveText,
  onDraftsChange,
  onHint,
  onFinish,
}: {
  station: OsceTaskStation;
  state: TaskState;
  mode: OsceMode;
  onOpenSection: (sectionId: string) => void;
  onAnswer: (itemId: string, optionIds: string[]) => void;
  onSaveText: (sectionId: string, text: string) => void;
  onDraftsChange: (drafts: Record<string, string>) => void;
  /** Request one contextual Practice hint, given the current written drafts. */
  onHint: (drafts: Record<string, string>) => Promise<HintOutcome>;
  onFinish: (drafts: Record<string, string>) => void;
}) {
  const [drafts, setDrafts] = useState<Record<string, string>>(() =>
    Object.fromEntries(Object.entries(state.freeText).map(([id, entry]) => [id, entry.text])),
  );
  useOsceTourPage({
    page: "station",
    stationKind: "task",
    stationType: station.type,
    format: state.format,
    mode,
  });
  const section =
    station.sections.find((entry) => entry.id === state.activeSectionId) ?? station.sections[0]!;
  const sectionIndex = station.sections.indexOf(section);
  const touched = touchedTaskSections(state, station);
  for (const [id, text] of Object.entries(drafts)) if (text.trim()) touched.add(id);
  const items = station.rubric.items.filter((item) => item.sectionId === section.id);
  const sectionHint = state.hintsUsed.some((hint) => hint.sectionId === section.id);
  const warning =
    mode === "learn"
      ? "default"
      : state.taskSecondsRemaining <= 30
        ? "final"
        : state.taskSecondsRemaining <= 60
          ? "warning"
          : "default";
  const clinician = station.actor.kind === "clinician" ? station.actor : null;
  const actorLine = clinician ? (section.actorLine ?? station.openingLine) : station.openingLine;

  useEffect(() => onDraftsChange(drafts), [drafts, onDraftsChange]);

  useEffect(() => {
    const timer = setTimeout(() => {
      for (const [id, text] of Object.entries(drafts)) {
        if ((state.freeText[id]?.text ?? "") !== text) onSaveText(id, text);
      }
    }, 500);
    return () => clearTimeout(timer);
  }, [drafts, onSaveText, state.freeText]);

  const finish = () => onFinish(drafts);
  const compact = useCompactLayout();

  if (compact) {
    return (
      <CompactTaskRoom
        station={station}
        state={state}
        mode={mode}
        sectionId={section.id}
        touched={touched}
        drafts={drafts}
        onDraftChange={(sectionId, text) =>
          setDrafts((current) => ({ ...current, [sectionId]: text }))
        }
        onOpenSection={onOpenSection}
        onAnswer={onAnswer}
        onHint={() => onHint(drafts)}
        onFinish={finish}
      />
    );
  }

  return (
    <main className="osce-shell osce-room mx-auto max-w-7xl pb-8">
      <StationHeader
        mode={mode}
        type={station.type}
        title={station.title}
        stage="station"
        format={state.format}
        tone={warning}
        timer={
          <StationTimer
            seconds={state.taskSecondsRemaining}
            overtimeSeconds={state.overtimeSeconds}
            label="Task time"
            relaxed={mode === "learn"}
          />
        }
        action={
          <>
            {mode === "practice" && (
              <HintButton
                mode={mode}
                used={state.hintsUsed.length}
                total={MAX_TASK_HINTS}
                nextCost={station.hintCost}
                onRequest={() => onHint(drafts)}
              />
            )}
            <FinishButton compact label="Finish task" onClick={finish} tourId="station-finish" />
          </>
        }
      />

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 xl:grid-cols-[minmax(0,1fr)_19rem]">
        <div className="space-y-4">
          <section className="clay-card relative overflow-hidden bg-gradient-to-br from-blue-soft via-lavender-soft/60 to-pink-soft p-4 md:p-5">
            <div className="relative grid grid-cols-[6rem_minmax(0,1fr)] items-center gap-3 md:grid-cols-[9rem_minmax(0,1fr)_7rem] md:gap-5">
              {clinician?.avatar ? (
                <div className="text-center">
                  <PatientAvatar
                    patient={{ name: clinician.name, sex: clinician.sex, avatar: clinician.avatar }}
                    expression="neutral"
                    respiratoryRate={14}
                    decorative
                    className="max-w-28"
                  />
                  <p className="-mt-1 text-xs font-black">{clinician.name}</p>
                  <p className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">
                    {clinician.title}
                  </p>
                </div>
              ) : (
                <div className="mx-auto grid aspect-square w-20 place-items-center rounded-[22px] bg-card shadow-sm md:w-24">
                  <ClipboardList className="size-9 text-pink" aria-hidden="true" />
                  <span className="-mt-3 text-[9px] font-black uppercase tracking-wider text-muted-foreground">
                    Clinical file
                  </span>
                </div>
              )}
              <SpeechBubble
                eyebrow={
                  clinician
                    ? `Receiving clinician · ${clinician.name}`
                    : "Station materials · Ready"
                }
                live
              >
                “{actorLine}”
              </SpeechBubble>
              <div className="hidden text-center md:block">
                <DrAmbrose expression="writing" accessory="clipboard" className="mx-auto w-20" />
                <p className="-mt-1 text-xs font-black">Dr. Ambrose</p>
                <p className="text-[9px] font-bold uppercase tracking-wider text-muted-foreground">
                  Examiner
                </p>
              </div>
            </div>
          </section>

          <section
            data-osce-tour="station-materials"
            className="clay-card bg-card p-4 md:p-5"
            aria-labelledby="workspace-title"
          >
            <p className="text-[10px] font-black uppercase tracking-[0.16em] text-pink">
              {station.workspaceEyebrow}
            </p>
            <h2 id="workspace-title" className="text-base font-black md:text-lg">
              {station.workspaceTitle}
            </h2>
            <Workspace station={station} />
          </section>

          <section
            data-osce-tour="station-sections"
            className="clay-card bg-card p-4 md:p-5"
            aria-labelledby="tasks-title"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 id="tasks-title" className="text-base font-black">
                Complete the station tasks
              </h2>
              <span
                className={`rounded-full px-2.5 py-1 text-[10px] font-black uppercase tracking-wider ${state.format === "guided" ? "bg-lavender-soft text-violet-800" : "bg-blue-soft text-sky-800"}`}
              >
                {state.format === "guided" ? "Structured choices" : "Written answers"}
              </span>
            </div>
            <div
              className="mt-3 flex gap-2 overflow-x-auto pb-2"
              role="tablist"
              aria-label="Station task sections"
            >
              {station.sections.map((entry) => {
                const selected = entry.id === section.id;
                return (
                  <button
                    key={entry.id}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    onClick={() => onOpenSection(entry.id)}
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-black transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink ${
                      selected
                        ? "bg-foreground text-background shadow-md"
                        : "bg-muted text-muted-foreground hover:bg-pink-soft hover:text-foreground"
                    }`}
                  >
                    {touched.has(entry.id) && <Check className="size-3.5" aria-hidden="true" />}
                    {entry.label}
                  </button>
                );
              })}
            </div>

            <div className="mt-3" role="tabpanel" aria-label={section.title}>
              <div>
                <h3 className="text-sm font-black">{section.title}</h3>
                <p className="mt-0.5 text-xs font-semibold text-muted-foreground">
                  {section.prompt}
                </p>
              </div>
              {mode === "learn" && (
                <p className="mt-3 rounded-2xl bg-mint-soft p-3 text-xs font-bold leading-relaxed">
                  <span className="font-black">Teaching point: </span>
                  {section.teachingPoint}
                </p>
              )}
              {sectionHint && mode === "practice" && (
                <p className="mt-3 flex gap-2 rounded-2xl bg-lavender-soft p-3 text-xs font-bold leading-relaxed">
                  <Lightbulb className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    <span className="font-black">Hint: </span>
                    {section.hint}
                  </span>
                </p>
              )}

              {state.format === "guided" ? (
                <div className="mt-4 grid gap-3 md:grid-cols-2">
                  {items.map((item) => (
                    <GuidedItemCard
                      key={item.id}
                      item={item}
                      answer={state.guidedAnswers[item.id]?.optionIds ?? null}
                      showFeedback={mode === "learn"}
                      onConfirm={(ids) => onAnswer(item.id, ids)}
                    />
                  ))}
                </div>
              ) : (
                <div className="mt-4">
                  <label htmlFor={`section-${section.id}`} className="sr-only">
                    {section.title}
                  </label>
                  <Textarea
                    id={`section-${section.id}`}
                    value={drafts[section.id] ?? ""}
                    maxLength={MAX_SECTION_TEXT}
                    onChange={(event) =>
                      setDrafts((current) => ({ ...current, [section.id]: event.target.value }))
                    }
                    rows={6}
                    placeholder={section.placeholder}
                    className="min-h-36 rounded-[20px] border-0 bg-muted/60 px-4 py-3 text-sm font-semibold leading-relaxed focus-visible:ring-2 focus-visible:ring-pink"
                  />
                  <p className="mt-1.5 text-right text-[10px] font-bold tabular-nums text-muted-foreground">
                    {(drafts[section.id] ?? "").length}/{MAX_SECTION_TEXT} · saved as you type
                  </p>
                </div>
              )}

              <div className="mt-4 flex items-center justify-between gap-2">
                <button
                  type="button"
                  disabled={sectionIndex === 0}
                  onClick={() => onOpenSection(station.sections[sectionIndex - 1]!.id)}
                  className="inline-flex items-center gap-1 rounded-full px-3 py-2 text-xs font-black text-muted-foreground hover:text-foreground disabled:opacity-40"
                >
                  <ArrowLeft className="size-4" aria-hidden="true" /> Previous
                </button>
                {sectionIndex < station.sections.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => onOpenSection(station.sections[sectionIndex + 1]!.id)}
                    className="clay-button inline-flex items-center gap-1 bg-pink-soft px-4 py-2 text-xs font-black"
                  >
                    Next: {station.sections[sectionIndex + 1]!.label}{" "}
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </button>
                ) : null}
              </div>
            </div>
          </section>

          <MeetExaminerBar vivaSeconds={station.vivaSeconds} onFinish={finish} />
        </div>

        <aside className="space-y-4">
          <ProgressChecklist
            caption="task sections touched"
            items={station.sections.map((entry) => ({
              id: entry.id,
              label: entry.label,
              done: touched.has(entry.id),
            }))}
          />
          <ScratchNotes storageKey={`jua-osce-notes:${station.id}`} />
          <StationRules
            mode={mode}
            taskSeconds={station.taskSeconds}
            vivaSeconds={station.vivaSeconds}
          />
        </aside>
      </div>
    </main>
  );
}

/** The workspace summary and clinical material (desktop card / compact sheet). */
function Workspace({ station }: { station: OsceTaskStation }) {
  return (
    <>
      {station.summary && (
        <div className="mt-3 rounded-[20px] bg-blue-soft/60 p-3.5">
          <p className="text-xs font-black">{station.summary.title}</p>
          <p className="mt-1 text-xs font-semibold leading-relaxed text-foreground/80">
            {station.summary.body}
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {station.summary.chips.map((chip) => (
              <span
                key={chip}
                className="rounded-full bg-card px-2.5 py-1 text-[10px] font-black shadow-sm"
              >
                {chip}
              </span>
            ))}
          </div>
        </div>
      )}
      <div className="mt-4">
        <MaterialsPanel materials={station.materials} />
      </div>
    </>
  );
}

/**
 * Below `lg`: Quit + task timer, tools (Checklist, Notes, Materials, Tips),
 * the clinician or clinical file with the section tabs fixed at the top; the
 * current section scrolls beneath, with Finish task and Next in the bottom bar.
 */
function CompactTaskRoom({
  station,
  state,
  mode,
  sectionId,
  touched,
  drafts,
  onDraftChange,
  onOpenSection,
  onAnswer,
  onHint,
  onFinish,
}: {
  station: OsceTaskStation;
  state: TaskState;
  mode: OsceMode;
  sectionId: string;
  touched: Set<string>;
  drafts: Record<string, string>;
  onDraftChange: (sectionId: string, text: string) => void;
  onOpenSection: (sectionId: string) => void;
  onAnswer: (itemId: string, optionIds: string[]) => void;
  onHint: () => Promise<HintOutcome>;
  onFinish: () => void;
}) {
  const hint = useHintRequest(state.hintsUsed.length, onHint);
  const section = station.sections.find((entry) => entry.id === sectionId)!;
  const sectionIndex = station.sections.indexOf(section);
  const previous = station.sections[sectionIndex - 1];
  const next = station.sections[sectionIndex + 1];
  const items = station.rubric.items.filter((item) => item.sectionId === section.id);
  const sectionHint = state.hintsUsed.some((entry) => entry.sectionId === section.id);
  const clinician = station.actor.kind === "clinician" ? station.actor : null;
  const actorLine = clinician ? (section.actorLine ?? station.openingLine) : station.openingLine;
  const typing = state.format !== "guided";

  const top = (
    <>
      <LiveTopRow
        timer={
          <StationTimer
            seconds={state.taskSecondsRemaining}
            overtimeSeconds={state.overtimeSeconds}
            label="Task time"
            relaxed={mode === "learn"}
          />
        }
      />
      <StationTools
        tools={[
          {
            id: "checklist",
            label: "Checklist",
            icon: ClipboardCheck,
            title: "Progress checklist",
            content: () => (
              <ProgressChecklist
                bare
                caption="task sections touched"
                items={station.sections.map((entry) => ({
                  id: entry.id,
                  label: entry.label,
                  done: touched.has(entry.id),
                }))}
              />
            ),
          },
          {
            id: "notes",
            label: "Notes",
            icon: NotebookPen,
            title: "Scratch notes",
            content: () => <ScratchNotes storageKey={`jua-osce-notes:${station.id}`} bare />,
          },
          {
            id: "materials",
            label: "Materials",
            icon: FileStack,
            title: station.workspaceTitle,
            description: station.workspaceEyebrow,
            tourId: "station-materials",
            content: () => <Workspace station={station} />,
          },
          {
            id: "tips",
            label: "Tips",
            icon: Lightbulb,
            title: "Tips",
            tourId: mode === "practice" ? "station-hint" : undefined,
            content: (close) => (
              <TipsSheetContent
                mode={mode}
                format={state.format}
                taskSeconds={station.taskSeconds}
                vivaSeconds={station.vivaSeconds}
                close={close}
                note={
                  mode === "learn"
                    ? "In Learn mode, each section shows a teaching point."
                    : undefined
                }
                hint={
                  mode === "practice" ? (
                    <HintPanel
                      mode={mode}
                      used={state.hintsUsed.length}
                      total={MAX_TASK_HINTS}
                      nextCost={station.hintCost}
                      hint={hint}
                      onActionDone={close}
                    />
                  ) : null
                }
              />
            ),
          },
        ]}
      />
      <section className="osce-live-patient">
        <div className="osce-live-patient-head">
          {clinician?.avatar ? (
            <div className="osce-live-avatar">
              <PatientAvatar
                patient={{ name: clinician.name, sex: clinician.sex, avatar: clinician.avatar }}
                expression="neutral"
                respiratoryRate={14}
                decorative
              />
            </div>
          ) : (
            <div className="osce-live-avatar grid aspect-square place-items-center">
              <ClipboardList className="size-8 text-pink" aria-hidden="true" />
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-black uppercase tracking-[0.16em] text-emerald-700">
              {clinician ? "Receiving clinician" : "Clinical file"}
            </p>
            <p className="truncate font-display text-base font-black leading-tight">
              {clinician ? clinician.name : station.workspaceTitle}
            </p>
            <p className="truncate text-xs font-bold text-muted-foreground">
              {clinician ? clinician.title : station.workspaceEyebrow}
            </p>
          </div>
        </div>
        <div className="osce-live-bubble" aria-live="polite">
          <p className="text-[10px] font-black uppercase tracking-[0.16em] text-mint">
            {clinician ? `Receiving clinician · ${clinician.name}` : "Station materials · Ready"}
          </p>
          <p className="mt-1 text-sm font-bold leading-relaxed">{`“${actorLine}”`}</p>
        </div>
      </section>
      <div className="osce-live-panel-head">
        <div className="osce-chip-row" role="tablist" aria-label="Station task sections">
          {station.sections.map((entry) => {
            const selected = entry.id === section.id;
            return (
              <button
                key={entry.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => onOpenSection(entry.id)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-4 text-xs font-black transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink ${
                  selected
                    ? "bg-foreground text-background shadow-md"
                    : "bg-muted text-muted-foreground"
                }`}
              >
                {touched.has(entry.id) && <Check className="size-3.5" aria-hidden="true" />}
                {entry.label}
              </button>
            );
          })}
        </div>
      </div>
    </>
  );

  const bar = (
    <>
      <BarButton onClick={onFinish} data-osce-tour="station-finish">
        <CircleCheck className="size-[1.1rem]" aria-hidden="true" /> Finish task
      </BarButton>
      {previous && (
        <button
          type="button"
          onClick={() => onOpenSection(previous.id)}
          aria-label={`Previous: ${previous.label}`}
          className="compact-icon-button size-12"
        >
          <ChevronLeft className="size-5" aria-hidden="true" />
        </button>
      )}
      {next && (
        <BarButton tone="soft" onClick={() => onOpenSection(next.id)}>
          <span className="truncate">{`Next: ${next.label}`}</span>
          <ArrowRight className="size-4 shrink-0" aria-hidden="true" />
        </BarButton>
      )}
    </>
  );

  return (
    <LiveStation
      label={station.title}
      top={top}
      bar={bar}
      className={`osce-room ${typing ? "osce-live-typing" : ""}`}
    >
      <section
        data-osce-tour="station-sections"
        className="osce-live-interaction"
        role="tabpanel"
        aria-label={section.title}
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <h2 className="text-base font-black">{section.title}</h2>
          <span
            className={`rounded-full px-2.5 py-1 text-[10px] font-black uppercase tracking-wider ${state.format === "guided" ? "bg-lavender-soft text-violet-800" : "bg-blue-soft text-sky-800"}`}
          >
            {state.format === "guided" ? "Structured choices" : "Written answers"}
          </span>
        </div>
        <p className="mt-1 text-sm font-semibold leading-relaxed text-muted-foreground">
          {section.prompt}
        </p>
        {mode === "learn" && (
          <p className="mt-3 rounded-2xl bg-mint-soft p-3 text-sm font-bold leading-relaxed">
            <span className="font-black">Teaching point: </span>
            {section.teachingPoint}
          </p>
        )}
        {sectionHint && mode === "practice" && (
          <p className="mt-3 flex gap-2 rounded-2xl bg-lavender-soft p-3 text-sm font-bold leading-relaxed">
            <Lightbulb className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span>
              <span className="font-black">Hint: </span>
              {section.hint}
            </span>
          </p>
        )}
        {typing ? (
          <div className="osce-free-form-live mt-3">
            <div className="osce-free-form-field">
              <label htmlFor={`section-${section.id}`} className="sr-only">
                {section.title}
              </label>
              <Textarea
                id={`section-${section.id}`}
                value={drafts[section.id] ?? ""}
                maxLength={MAX_SECTION_TEXT}
                onChange={(event) => onDraftChange(section.id, event.target.value)}
                placeholder={section.placeholder}
                className="min-h-36 flex-1 resize-none rounded-[20px] border-0 bg-muted/60 px-4 py-3 text-base font-semibold leading-relaxed focus-visible:ring-2 focus-visible:ring-pink"
              />
              <p className="mt-1.5 text-right text-[11px] font-bold tabular-nums text-muted-foreground">
                {`${(drafts[section.id] ?? "").length}/${MAX_SECTION_TEXT} · saved as you type`}
              </p>
            </div>
          </div>
        ) : (
          <div className="mt-4 grid gap-3">
            {items.map((item) => (
              <GuidedItemCard
                key={item.id}
                item={item}
                answer={state.guidedAnswers[item.id]?.optionIds ?? null}
                showFeedback={mode === "learn"}
                onConfirm={(ids) => onAnswer(item.id, ids)}
                compact
              />
            ))}
          </div>
        )}
      </section>
    </LiveStation>
  );
}

function GuidedItemCard({
  item,
  answer,
  showFeedback,
  onConfirm,
  compact = false,
}: {
  item: TaskRubricItem;
  answer: string[] | null;
  showFeedback: boolean;
  onConfirm: (optionIds: string[]) => void;
  /** Compact layout: larger text and touch targets. */
  compact?: boolean;
}) {
  const [selected, setSelected] = useState<string[]>(answer ?? []);
  const locked = answer !== null;
  const fraction = locked ? guidedItemFraction(item, answer) : 0;

  function toggle(optionId: string) {
    if (locked) return;
    if (item.guided.type === "single") {
      setSelected([optionId]);
      return;
    }
    setSelected((current) =>
      current.includes(optionId) ? current.filter((id) => id !== optionId) : [...current, optionId],
    );
  }

  return (
    <article
      className={`rounded-[20px] border p-4 ${locked ? "border-transparent bg-muted/60" : "border-transparent bg-pink-soft/70 shadow-sm"}`}
    >
      <p className="text-sm font-black leading-snug">{item.guided.prompt}</p>
      <p className="mt-1 text-[10px] font-black uppercase tracking-wider text-muted-foreground">
        {item.guided.type === "single" ? "Choose one" : "Select all that apply"}
      </p>
      <div
        className="mt-3 space-y-2"
        role={item.guided.type === "single" ? "radiogroup" : "group"}
        aria-label={item.guided.prompt}
      >
        {item.guided.options.map((option) => {
          const active = (locked ? answer : selected).includes(option.id);
          const reveal = locked && showFeedback;
          return (
            <button
              key={option.id}
              type="button"
              role={item.guided.type === "single" ? "radio" : "checkbox"}
              aria-checked={active}
              disabled={locked}
              onClick={() => toggle(option.id)}
              className={`flex w-full items-start gap-2 rounded-2xl px-3 text-left font-bold transition-all ${compact ? "min-h-11 py-2.5 text-sm" : "py-2 text-xs"} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink ${
                active ? "bg-card shadow-sm ring-2 ring-pink/40" : "bg-card/60 hover:bg-card"
              } ${reveal && option.correct ? "ring-2 ring-mint" : ""}`}
            >
              <span
                className={`mt-0.5 grid size-4 shrink-0 place-items-center ${item.guided.type === "single" ? "rounded-full" : "rounded"} ${active ? "bg-pink text-white" : "border border-border bg-background"}`}
                aria-hidden="true"
              >
                {active && <Check className="size-3" />}
              </span>
              <span className="flex-1 leading-relaxed">{option.text}</span>
              {reveal && option.correct && (
                <Check className="size-4 shrink-0 text-emerald-700" aria-label="Correct" />
              )}
              {reveal && active && !option.correct && (
                <X className="size-4 shrink-0 text-rose-700" aria-label="Incorrect" />
              )}
            </button>
          );
        })}
      </div>
      {locked ? (
        <p className="mt-3 text-[11px] font-black text-muted-foreground">
          {showFeedback
            ? fraction >= 1
              ? "Correct."
              : fraction > 0
                ? "Partly correct."
                : "Not quite."
            : "Answer recorded."}
        </p>
      ) : (
        <button
          type="button"
          disabled={!selected.length}
          onClick={() => onConfirm(selected)}
          className={`clay-button mt-3 inline-flex items-center gap-1.5 bg-foreground font-black text-background disabled:opacity-40 ${compact ? "min-h-11 px-5 text-sm" : "px-4 py-2 text-xs"}`}
        >
          Confirm <ArrowRight className="size-3.5" aria-hidden="true" />
        </button>
      )}
      {locked && showFeedback && (
        <p className="mt-2 rounded-2xl bg-mint-soft p-2.5 text-[11px] font-semibold leading-relaxed">
          {item.guided.explanation}
        </p>
      )}
    </article>
  );
}
