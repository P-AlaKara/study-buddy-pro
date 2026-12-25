import type { ReactNode } from "react";
import { ArrowRight, Check, ChevronDown, HeartPulse, MapPin, Syringe, XCircle } from "lucide-react";
import type { Consequence, DebriefModel, ExploredItem, TestVerdict } from "../debrief.js";

/** What the student looked for: key findings found and missed, and everything else explored. */
export function FindingsReview({ debrief }: { debrief: DebriefModel }) {
  const groups = [
    {
      title: "History",
      noun: "history topic",
      items: debrief.explored.filter((item) => item.kind === "history"),
    },
    {
      title: "Examinations",
      noun: "examination",
      items: debrief.explored.filter((item) => item.kind === "examination"),
    },
  ];
  return (
    <section className="case-panel p-5 md:p-6" aria-labelledby="findings-review-title">
      <h2 id="findings-review-title" className="text-lg font-black">
        Assessment review
      </h2>
      <p className="mt-1 text-xs font-semibold text-slate-500">
        The key findings that solve this case, and what you explored.
      </p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <FindingColumn
          title="Found"
          tone="found"
          empty="No key findings were uncovered before the case ended."
        >
          {debrief.foundKeyClues.map((clue) => (
            <li key={clue.actionId} className="rounded-2xl bg-emerald-50 p-3">
              <p className="flex items-center gap-2 text-xs font-black text-emerald-800">
                <Check className="size-3.5 shrink-0" /> +{clue.discoveredAtMinute} min ·{" "}
                {clue.label}
              </p>
              <p className="mt-1.5 line-clamp-3 text-[11px] leading-relaxed text-slate-600">
                {clue.result}
              </p>
            </li>
          ))}
        </FindingColumn>
        <FindingColumn title="Missed" tone="missed" empty="You found every key finding.">
          {debrief.missedFindings.map((finding) => (
            <li key={finding.actionId} className="rounded-2xl bg-red-50 p-3">
              <p className="flex items-center gap-2 text-xs font-black text-red-800">
                <XCircle className="size-3.5 shrink-0" /> {finding.label}
              </p>
              <p className="mt-1.5 line-clamp-3 text-[11px] leading-relaxed text-slate-600">
                {finding.wouldShow}
              </p>
              {finding.where && (
                <p className="mt-1.5 flex items-start gap-1 text-[10px] font-bold text-red-900/70">
                  <MapPin className="mt-px size-3 shrink-0" aria-hidden="true" />
                  <span>
                    <span className="sr-only">Where to find it: </span>
                    {finding.where}
                  </span>
                </p>
              )}
            </li>
          ))}
        </FindingColumn>
      </div>

      {debrief.explored.length > 0 && (
        <details className="group mt-4 rounded-2xl bg-slate-50">
          <summary className="flex cursor-pointer list-none items-center gap-2 rounded-2xl px-4 py-3 text-xs font-black text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#168d91] [&::-webkit-details-marker]:hidden">
            Everything you explored
            <span className="font-bold text-slate-500">
              {groups
                .filter(({ items }) => items.length > 0)
                .map(({ items, noun }) => `${items.length} ${noun}${items.length === 1 ? "" : "s"}`)
                .join(" · ")}
            </span>
            <ChevronDown
              className="ml-auto size-4 transition-transform group-open:rotate-180"
              aria-hidden="true"
            />
          </summary>
          <div className="space-y-4 px-4 pb-4">
            {groups.map(
              ({ title, items }) =>
                items.length > 0 && <ExploredList key={title} title={title} items={items} />,
            )}
          </div>
        </details>
      )}
    </section>
  );
}

function ExploredList({ title, items }: { title: string; items: ExploredItem[] }) {
  return (
    <div>
      <h3 className="text-[10px] font-black uppercase tracking-[0.14em] text-slate-500">{title}</h3>
      <dl className="mt-1.5 space-y-2">
        {items.map((item) => (
          <div key={item.id} className="text-[11px] leading-relaxed">
            <dt className="font-black text-slate-800">
              {item.label}{" "}
              <span className="font-mono font-bold text-slate-500">+{item.minute} min</span>
            </dt>
            <dd className={item.found ? "text-slate-600" : "text-slate-500"}>
              {item.found || "Nothing documented"}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function FindingColumn({
  title,
  tone,
  empty,
  children,
}: {
  title: string;
  tone: "found" | "missed";
  empty: string;
  children: ReactNode[];
}) {
  return (
    <div>
      <p
        className={`text-[10px] font-black uppercase tracking-[0.14em] ${tone === "found" ? "text-emerald-700" : "text-red-700"}`}
      >
        {title} · {children.length}
      </p>
      <ul className="mt-2 space-y-2">
        {children.length > 0 ? (
          children
        ) : (
          <li className="rounded-2xl bg-slate-50 p-3 text-xs font-semibold text-slate-500">
            {empty}
          </li>
        )}
      </ul>
    </div>
  );
}

const VERDICTS: Record<TestVerdict, { label: string; className: string }> = {
  key: { label: "Key", className: "bg-emerald-100 text-emerald-800" },
  useful: { label: "Useful", className: "bg-[#dff4f1] text-[#0d686d]" },
  reasonable: { label: "Reasonable", className: "bg-slate-100 text-slate-700" },
  low_yield: { label: "Low yield", className: "bg-amber-100 text-amber-900" },
  harmful: { label: "Harmful", className: "bg-red-100 text-red-800" },
};

/** Each test ordered, whether it helped, and what it cost. */
export function InvestigationReview({
  debrief,
  lowYieldPenalty,
}: {
  debrief: DebriefModel;
  /** Points each low-yield test took off (zero or negative). */
  lowYieldPenalty: number;
}) {
  const { tests } = debrief;
  const spent = tests.reduce((sum, test) => sum + test.cost, 0);
  const lowYield = tests.filter((test) => test.verdict === "low_yield").length;
  return (
    <section className="case-panel p-5 md:p-6" aria-labelledby="investigation-review-title">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="investigation-review-title" className="text-lg font-black">
          Investigation choices
        </h2>
        {tests.length > 0 && (
          <p className="text-xs font-bold text-slate-500">
            {tests.length} {tests.length === 1 ? "test" : "tests"} · ${spent}
          </p>
        )}
      </div>
      {tests.length === 0 ? (
        <p className="mt-2 text-xs font-semibold text-slate-500">You ordered no tests.</p>
      ) : (
        <ul className="mt-3 divide-y divide-slate-100">
          {tests.map((test) => {
            const verdict = VERDICTS[test.verdict];
            return (
              <li key={test.id} className="flex items-center gap-3 py-2">
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-black text-slate-800">{test.label}</p>
                  <p className="text-[10px] font-semibold text-slate-500">
                    Back at +{test.minute} min · {test.minutes} min · ${test.cost}
                  </p>
                </div>
                <span
                  className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-black ${verdict.className}`}
                >
                  {verdict.label}
                </span>
              </li>
            );
          })}
        </ul>
      )}
      {lowYield > 0 && (
        <p className="mt-3 text-[11px] font-semibold leading-relaxed text-slate-500">
          Low-yield tests could not have changed your thinking about this patient
          {lowYieldPenalty < 0 && ` and took off ${Math.abs(lowYieldPenalty)} points each`}. Routine
          baseline tests never lose points.
        </p>
      )}
    </section>
  );
}

/** What delays and treatments did to the vital signs. */
export function ConsequencesReview({ consequences }: { consequences: Consequence[] }) {
  if (consequences.length === 0) return null;
  return (
    <section className="case-panel p-5 md:p-6" aria-labelledby="consequences-title">
      <h2 id="consequences-title" className="text-lg font-black">
        What your decisions changed
      </h2>
      <ol className="mt-4 space-y-3">
        {consequences.map((consequence) => {
          const worse = consequence.kind === "deterioration";
          const Icon = worse ? HeartPulse : Syringe;
          return (
            <li key={consequence.id} className="flex gap-3">
              <span
                className={`grid size-8 shrink-0 place-items-center rounded-full ${worse ? "bg-red-100 text-red-700" : "bg-[#dff4f1] text-[#107b80]"}`}
                aria-hidden="true"
              >
                <Icon className="size-4" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-black text-slate-800">
                  <span className="font-mono text-slate-500">+{consequence.minute} min</span>{" "}
                  {consequence.title}
                </p>
                <ul className="mt-1 flex flex-wrap gap-1.5">
                  {consequence.changes.map((change) => (
                    <li
                      key={change.vital}
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-black ${change.worse ? "bg-red-50 text-red-800" : "bg-emerald-50 text-emerald-800"}`}
                    >
                      {change.vital} {change.from}
                      <ArrowRight className="size-2.5" aria-hidden="true" />
                      <span className="sr-only">to</span>
                      {change.to}
                      <span className="sr-only">{change.worse ? "(worse)" : "(better)"}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
