import { Link, useNavigate } from "@tanstack/react-router";
import { useMemo, useRef, useState, type CSSProperties } from "react";
import {
  BookOpen,
  CheckCircle2,
  CircleDashed,
  LogOut,
  Play,
  RotateCcw,
  SkipForward,
  TriangleAlert,
  X,
} from "lucide-react";
import { initialAttempt } from "../../pathways/engine/lifecycle";
import type { MicroscopyActivityDef } from "../../pathways/engine/types";
import {
  ACTIVITY_LIST,
  derivativesOf,
  getSpecimen,
  getTopic,
  GROUPS,
  TOPIC_LIST,
} from "../content";
import { displayPolicy } from "../policy";
import { buildPracticeSession, outcomeOf, practicePool, summarisePractice } from "../practice";
import { TEMPLATE_LABEL, type HistologyActivity } from "../schema";
import { MicroscopeViewer, type MicroscopeHandle } from "../viewer/microscope-viewer";
import { activitySpecimen, activityViewerState, isResolved } from "./activity-overlay";
import { ActivityPanel, placePendingTerm, toggleClaim } from "./activity-panel";
import { CompareView } from "./compare-view";
import { LabMenuItem, LabTipsScope } from "../../ui/compact-chrome";
import {
  HlBar,
  HlSheet,
  hlSheetHeight,
  hlSideRoom,
  hlSideways,
  useViewport,
  type HlSheetSize,
} from "./compact";
import { SourceCredit } from "./specimen-info";
import { Brand, useAttempts, useIsMobile, useReducedMotion } from "./workspace";
import "../../anatomy-lab.css";
import "../../pathways/ui/pathways.css";
import "./histology.css";
import { AppErrorBoundary } from "@/components/errors/error-boundary";

type Template = MicroscopyActivityDef["template"];

/**
 * Independent practice. Temporary by design: the session, answers and recap live in React state
 * and disappear when the page closes. Names, annotations, reference text and revealing source
 * titles stay hidden until each item is answered or its solution is shown.
 */
export function HistologyPractice({ initialTopics }: { initialTopics: string[] }) {
  const isMobile = useIsMobile();
  return (
    <LabTipsScope enabled={isMobile}>
      <PracticeScreens initialTopics={initialTopics} isMobile={isMobile} />
    </LabTipsScope>
  );
}

function PracticeScreens({
  initialTopics,
  isMobile,
}: {
  initialTopics: string[];
  isMobile: boolean;
}) {
  const reducedMotion = useReducedMotion();
  const navigate = useNavigate();
  const viewport = useViewport();
  const sideways = hlSideways(isMobile, viewport);
  const [topics, setTopics] = useState<string[]>(initialTopics.filter((t) => getTopic(t)));
  const [types, setTypes] = useState<Template[]>([]);
  const [count, setCount] = useState(10);
  const [session, setSession] = useState<HistologyActivity[] | null>(null);
  const [limited, setLimited] = useState<{ requested: number; available: number } | null>(null);
  const [index, setIndex] = useState(0);
  const [recap, setRecap] = useState(false);
  const [seed, setSeed] = useState(() => String(Date.now()));
  const { attempts, run, reset } = useAttempts();

  const pool = useMemo(
    () => practicePool(ACTIVITY_LIST, { topicIds: topics, templates: types }),
    [topics, types],
  );
  const allTypes = useMemo(
    () => [
      ...new Set(practicePool(ACTIVITY_LIST, { topicIds: topics }).map((a) => a.def.template)),
    ],
    [topics],
  );

  const start = (items?: HistologyActivity[]) => {
    const specimens = new Map(
      ACTIVITY_LIST.flatMap((a) => a.specimenIds).map((id) => [id, getSpecimen(id)!] as const),
    );
    const s = items
      ? { items, requested: items.length, available: items.length, limited: false }
      : buildPracticeSession(pool, count, seed, specimens);
    reset();
    setSession(s.items);
    setLimited(s.limited ? { requested: s.requested, available: s.available } : null);
    setIndex(0);
    setRecap(false);
    setSeed(String(Date.now()));
  };

  const shell = (body: React.ReactNode, title: string) => (
    <div
      className="anatomy-lab gw hl"
      data-mobile={isMobile}
      data-practice={isMobile || undefined}
      data-sideways={sideways || undefined}
      style={
        sideways ? ({ "--hl-side-r": `${hlSideRoom(viewport.w)}px` } as CSSProperties) : undefined
      }
    >
      {isMobile ? (
        <HlBar
          exitTo={{ label: "Histology Lab", to: "/labs/anatomy/histology" }}
          title={title}
          sub="Histology Lab · Practice"
          menu={
            <LabMenuItem
              icon={<LogOut size={17} />}
              hint="Nothing from this session is kept"
              onSelect={() => void navigate({ to: "/labs/anatomy/histology" })}
            >
              Exit practice
            </LabMenuItem>
          }
        />
      ) : (
        <header className="hl-header">
          <Brand>
            <p>Histology Lab · Practice</p>
            <h1>{title}</h1>
          </Brand>
          <div className="hl-actions" style={{ marginLeft: "auto" }}>
            <Link to="/labs/anatomy/histology" className="al-action" aria-label="Exit practice">
              <X size={15} />
              {!isMobile && "Exit"}
            </Link>
          </div>
        </header>
      )}
      {body}
    </div>
  );

  // ---------------------------------------------------------------- configuration
  if (!session)
    return shell(
      <div className="hl-center">
        <section className="hl-sheet-card al-panel" aria-labelledby="pc-title">
          <p className="al-eyebrow">Independent practice</p>
          <h2 id="pc-title" className="hl-h2">
            Recognise tissues on your own
          </h2>
          <p className="hl-text">
            One item at a time, with names and annotations hidden until you answer. Retry, skip or
            stop whenever you like — nothing is scored or saved.
          </p>
          <h3 className="hl-h3">Topics</h3>
          {GROUPS.map((g) => {
            const groupTopics = TOPIC_LIST.filter((t) => t.groupId === g.id);
            if (!groupTopics.length) return null;
            return (
              <fieldset key={g.id} className="hl-check-group">
                <legend className="hl-basis">{g.title}</legend>
                <div className="hl-check-grid">
                  {groupTopics.map((t) => (
                    <label key={t.id} className="hl-check">
                      <input
                        type="checkbox"
                        checked={topics.includes(t.id)}
                        onChange={() =>
                          setTopics((x) =>
                            x.includes(t.id) ? x.filter((y) => y !== t.id) : [...x, t.id],
                          )
                        }
                      />
                      {t.title}
                    </label>
                  ))}
                </div>
              </fieldset>
            );
          })}
          <p className="hl-basis" style={{ marginTop: 6 }}>
            No topic selected = all topics.
          </p>
          <h3 className="hl-h3">Activity types</h3>
          <div className="hl-check-grid">
            {allTypes.map((t) => (
              <label key={t} className="hl-check">
                <input
                  type="checkbox"
                  checked={types.includes(t)}
                  onChange={() =>
                    setTypes((x) => (x.includes(t) ? x.filter((y) => y !== t) : [...x, t]))
                  }
                />
                {TEMPLATE_LABEL[t]}
              </label>
            ))}
          </div>
          <h3 className="hl-h3">Number of items</h3>
          <div className="hl-seg-sm" role="group" aria-label="Number of items">
            {[5, 10, 15, 25].map((n) => (
              <button key={n} type="button" aria-pressed={count === n} onClick={() => setCount(n)}>
                {n}
              </button>
            ))}
          </div>
          <p className="hl-text" style={{ marginTop: 14 }}>
            {pool.length} approved activit{pool.length === 1 ? "y matches" : "ies match"}.
            {pool.length < count &&
              pool.length > 0 &&
              ` Your session will have ${pool.length} — items are never repeated to fill it.`}
          </p>
          {pool.length ? (
            <button type="button" className="al-action primary" onClick={() => start()}>
              <Play size={15} /> Start practice
            </button>
          ) : (
            <div className="hl-note" role="status">
              <TriangleAlert size={15} aria-hidden />
              <span>
                No approved practice activities match. Choose other topics or types, or explore{" "}
                <Link to="/labs/anatomy/histology" className="al-link-btn">
                  the available topics
                </Link>
                .
              </span>
            </div>
          )}
        </section>
      </div>,
      "Set up practice",
    );

  // ---------------------------------------------------------------- recap
  if (recap) {
    const outcomes = session.map((a) => outcomeOf(a.id, attempts[a.id]));
    const r = summarisePractice(outcomes);
    const missed = session.filter((a) => r.missed.includes(a.id) || r.skipped.includes(a.id));
    return shell(
      <div className="hl-center">
        <section className="hl-sheet-card al-panel" aria-labelledby="rc-title">
          <p className="al-eyebrow">Recap · this session only</p>
          <h2 id="rc-title" className="hl-h2">
            {r.attempted} of {r.total} attempted · {r.correctFirstTime} right first time
          </h2>
          <ul className="hl-recap-list">
            {session.map((a, i) => {
              const o = outcomes[i]!;
              return (
                <li key={a.id}>
                  {o.firstTime ? (
                    <CheckCircle2 size={16} aria-hidden />
                  ) : o.skipped ? (
                    <SkipForward size={16} aria-hidden />
                  ) : (
                    <CircleDashed size={16} aria-hidden />
                  )}
                  <span>
                    <strong>{a.title}</strong>
                    <span className="hl-basis">
                      {" "}
                      ·{" "}
                      {o.firstTime
                        ? "right first time"
                        : o.skipped
                          ? "skipped"
                          : o.solutionShown
                            ? "solution viewed"
                            : o.independent
                              ? "right after retrying"
                              : "not yet right"}
                    </span>
                  </span>
                  <span style={{ display: "flex", gap: 4 }}>
                    <button
                      type="button"
                      className="al-link-btn"
                      onClick={() => {
                        setRecap(false);
                        setIndex(i);
                      }}
                    >
                      Review
                    </button>
                    {a.topicIds[0] && (
                      <Link
                        to="/labs/anatomy/histology/topics/$topicId"
                        params={{ topicId: a.topicIds[0] }}
                        className="al-link-btn"
                      >
                        <BookOpen size={13} /> Topic
                      </Link>
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 16 }}>
            {missed.length > 0 && (
              <button type="button" className="al-action primary" onClick={() => start(missed)}>
                <RotateCcw size={15} /> Retry {missed.length} missed
              </button>
            )}
            <button type="button" className="al-action" onClick={() => setSession(null)}>
              New session
            </button>
            <Link to="/labs/anatomy/histology" className="al-action">
              Exit
            </Link>
          </div>
          <p className="hl-basis" style={{ marginTop: 12 }}>
            This recap is not saved. Closing the page clears it.
          </p>
        </section>
      </div>,
      "Practice recap",
    );
  }

  const item = session[index]!;
  return shell(
    <PracticeItem
      key={item.id}
      item={item}
      index={index}
      total={session.length}
      limited={limited}
      attempt={attempts[item.id] ?? initialAttempt(item.def)}
      attempts={attempts}
      run={run}
      isMobile={isMobile}
      reducedMotion={reducedMotion}
      onPrev={index > 0 ? () => setIndex(index - 1) : null}
      onNext={() => (index + 1 < session.length ? setIndex(index + 1) : setRecap(true))}
      onFinish={() => setRecap(true)}
    />,
    `Item ${index + 1} of ${session.length}`,
  );
}

function PracticeItem(p: {
  item: HistologyActivity;
  index: number;
  total: number;
  limited: { requested: number; available: number } | null;
  attempt: ReturnType<typeof initialAttempt>;
  attempts: ReturnType<typeof useAttempts>["attempts"];
  run: ReturnType<typeof useAttempts>["run"];
  isMobile: boolean;
  reducedMotion: boolean;
  onPrev: (() => void) | null;
  onNext: () => void;
  onFinish: () => void;
}) {
  const { item, attempt } = p;
  const def = item.def;
  const resolved = isResolved(attempt);
  const policy = displayPolicy("practice", { def, resolved });
  const [numbered, setNumbered] = useState(false);
  const [pendingTerm, setPendingTerm] = useState<string | null>(null);
  const [opened, setOpened] = useState<string | null>(
    activitySpecimen(def) ?? item.specimenIds[0] ?? null,
  );
  const viewer = useRef<MicroscopeHandle>(null);
  const [sheet, setSheet] = useState<HlSheetSize>("half");
  const viewport = useViewport();
  const sideways = hlSideways(p.isMobile, viewport);
  const act = (a: Parameters<typeof p.run>[2]) => p.run(item.id, def, a);
  const specimen = opened ? getSpecimen(opened) : undefined;
  const av =
    specimen && activitySpecimen(def) === specimen.id
      ? activityViewerState(def, attempt, { numbered, pendingTerm })
      : null;
  const insets = sideways
    ? { top: 72, left: 0, right: hlSideRoom(viewport.w), bottom: 8 }
    : p.isMobile
      ? { top: 72, left: 0, right: 0, bottom: hlSheetHeight(sheet, viewport.h) }
      : { top: 74, left: 0, right: 408, bottom: 30 };

  const panel = (
    <ActivityPanel
      def={def}
      seed={item.id}
      attempt={attempt}
      act={act}
      independent
      numbered={numbered}
      setNumbered={setNumbered}
      pendingTerm={pendingTerm}
      setPendingTerm={setPendingTerm}
      onOpenSpecimen={setOpened}
      header={
        <>
          <p className="al-eyebrow">
            {TEMPLATE_LABEL[def.template]} · {p.index + 1} of {p.total}
          </p>
          <h2 className="hl-h2">{resolved ? item.title : item.neutralTitle}</h2>
          {p.limited && p.index === 0 && (
            <p className="hl-note" role="status">
              <TriangleAlert size={15} aria-hidden />
              <span>
                Only {p.limited.available} approved activities match your choices, so this session
                has {p.total} instead of {p.limited.requested}. Nothing is repeated to fill it.
              </span>
            </p>
          )}
        </>
      }
      footer={
        specimen ? (
          <div className="hl-card">
            <p className="al-eyebrow">Image credit</p>
            <SourceCredit specimen={specimen} revealTitle={policy.sourceTitle} />
            {resolved && (
              <p className="hl-text" style={{ marginTop: 8 }}>
                {specimen.title}
              </p>
            )}
          </div>
        ) : null
      }
      nav={{
        onPrev: p.onPrev,
        onSkip: p.onNext,
        onNext: p.onNext,
        nextLabel: p.index + 1 < p.total ? "Next item" : "See recap",
      }}
    />
  );

  const finish = (
    <button type="button" className="al-link-btn" style={{ marginTop: 10 }} onClick={p.onFinish}>
      Finish now and see the recap
    </button>
  );

  if (def.template === "compare_tissues")
    return (
      <CompareView
        isMobile={p.isMobile}
        reducedMotion={p.reducedMotion}
        initialA={def.specimenA}
        initialB={def.specimenB}
        activityId={item.id}
        attempts={p.attempts}
        run={p.run}
        onLocation={() => undefined}
        locked
        nav={{
          onPrev: p.onPrev,
          onSkip: p.onNext,
          onNext: p.onNext,
          nextLabel: p.index + 1 < p.total ? "Next item" : "See recap",
        }}
      />
    );

  return (
    <div
      style={
        {
          "--hl-inset-right": `${insets.right}px`,
          "--hl-inset-bottom": `${insets.bottom}px`,
        } as CSSProperties
      }
    >
      {specimen ? (
        <AppErrorBoundary
          scope="Histology: microscope viewer"
          title="This micrograph couldn't be shown"
          resetKeys={[specimen.id]}
        >
          <MicroscopeViewer
            ref={viewer}
            specimenId={specimen.id}
            derivatives={derivativesOf(specimen)}
            alt={policy.names ? `Micrograph: ${specimen.title}` : "Unlabelled micrograph"}
            regions={av?.regions ?? []}
            selectMode={av?.selectMode ?? "none"}
            pointMarker={av?.pointMarker ?? null}
            pointTone={av?.pointTone ?? "pending"}
            insets={insets}
            reducedMotion={p.reducedMotion}
            onPointSelect={(pt) =>
              act({ type: "respond", response: { kind: "point", x: pt.x, y: pt.y } })
            }
            onAnnotationSelect={(id) => {
              if (!id) return;
              if (def.template === "label_micrograph" && pendingTerm) {
                placePendingTerm(def, attempt, act, id, pendingTerm);
                setPendingTerm(null);
              } else if (def.template === "spot_the_error") toggleClaim(def, attempt, act, id);
              else if (def.template === "identify_image_region")
                act({ type: "respond", response: { kind: "region", id } });
            }}
          />
        </AppErrorBoundary>
      ) : (
        <div className="hl-center" style={{ paddingRight: insets.right }}>
          <p className="hl-text" style={{ marginTop: 80 }}>
            This item has no image — answer it in the panel.
          </p>
        </div>
      )}
      {p.isMobile ? (
        <HlSheet size={sheet} onSize={setSheet} label="Practice item">
          {panel}
          {finish}
        </HlSheet>
      ) : (
        <aside className="hl-right al-panel" data-size="half" aria-label="Practice item">
          <div className="hl-scroll" style={{ paddingTop: 14 }}>
            {panel}
            {finish}
          </div>
        </aside>
      )}
    </div>
  );
}
