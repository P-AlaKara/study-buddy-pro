// Clinical material on the desk: lab tables, observations, notes, images and
// ECGs. Images and ECGs open in the shared zoom/pan viewer.
import { useState } from "react";
import { FileText, FlaskConical, HeartPulse, Image as ImageIcon, Stethoscope } from "lucide-react";
import { CaseImageViewer } from "@/features/case-challenge/components/case-image-viewer";
import { ECG_ATTRIBUTION, ecgAltText, ecgDataUrl } from "@/features/case-challenge/ecg";
import type { CaseActionResult } from "@/features/case-challenge/schema";
import type { StationArtifact } from "../task-schema.js";

const VIEWER_RESULT: CaseActionResult = { type: "image", content: "" };

const ICONS: Record<StationArtifact["kind"], typeof FileText> = {
  lab_table: FlaskConical,
  observations: Stethoscope,
  text: FileText,
  image: ImageIcon,
  ecg: HeartPulse,
};

function flagClass(flag: string | null): string {
  if (flag === "critical") return "font-black text-rose-700";
  if (flag === "high" || flag === "low") return "font-black text-pink";
  return "";
}

export function ArtifactView({ artifact }: { artifact: StationArtifact }) {
  switch (artifact.kind) {
    case "lab_table":
      return (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <caption className="sr-only">{artifact.title}</caption>
            <thead>
              <tr className="text-[10px] uppercase tracking-wider text-muted-foreground">
                <th scope="col" className="py-2 pr-3 font-black">
                  Parameter
                </th>
                <th scope="col" className="py-2 pr-3 font-black">
                  Result
                </th>
                <th scope="col" className="py-2 font-black">
                  Reference
                </th>
              </tr>
            </thead>
            <tbody>
              {artifact.rows.map((row) => (
                <tr key={row.parameter} className="border-t border-border/60">
                  <th scope="row" className="py-2 pr-3 font-bold">
                    {row.parameter}
                  </th>
                  <td className={`py-2 pr-3 font-mono tabular-nums ${flagClass(row.flag)}`}>
                    {row.result} {row.unit}
                    {row.flag && <span className="sr-only"> ({row.flag})</span>}
                  </td>
                  <td className="py-2 font-mono text-muted-foreground tabular-nums">
                    {row.reference}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {artifact.footnote && (
            <p className="mt-2 text-[10px] font-semibold text-muted-foreground">
              {artifact.footnote}
            </p>
          )}
        </div>
      );
    case "observations":
      return (
        <dl className="grid gap-2 sm:grid-cols-2">
          {artifact.items.map((entry) => (
            <div key={entry.label} className="rounded-2xl bg-card px-3 py-2 shadow-sm">
              <dt className="text-[10px] font-black uppercase tracking-wider text-muted-foreground">
                {entry.label}
              </dt>
              <dd
                className={`text-sm font-bold ${entry.flag === "critical" ? "text-rose-700" : entry.flag === "abnormal" ? "text-pink" : ""}`}
              >
                {entry.value}
              </dd>
            </div>
          ))}
        </dl>
      );
    case "text":
      return (
        <div className="space-y-2 text-sm font-semibold leading-relaxed text-foreground/85">
          {artifact.paragraphs.map((paragraph) => (
            <p key={paragraph}>{paragraph}</p>
          ))}
        </div>
      );
    case "image":
      return (
        <div className="mx-auto max-w-3xl">
          <CaseImageViewer
            media={{
              src: artifact.src,
              altText: artifact.altText,
              attribution: artifact.attribution,
              sourceUrl: artifact.sourceUrl,
            }}
            result={VIEWER_RESULT}
          />
        </div>
      );
    case "ecg":
      return (
        <div className="mx-auto max-w-3xl">
          <CaseImageViewer
            media={{
              src: ecgDataUrl(artifact.ecg),
              altText: ecgAltText(artifact.ecg),
              attribution: ECG_ATTRIBUTION,
              sourceUrl: "",
            }}
            result={VIEWER_RESULT}
          />
        </div>
      );
  }
}

/** Materials as tabs when there is imaging; otherwise side by side. */
export function MaterialsPanel({ materials }: { materials: StationArtifact[] }) {
  const [activeId, setActiveId] = useState(materials[0]?.id ?? "");
  const hasImaging = materials.some((entry) => entry.kind === "image" || entry.kind === "ecg");

  if (!hasImaging && materials.length <= 2) {
    return (
      <div
        className={`grid grid-cols-[minmax(0,1fr)] gap-3 ${materials.length > 1 ? "md:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]" : ""}`}
      >
        {materials.map((artifact) => {
          const Icon = ICONS[artifact.kind];
          return (
            <article
              key={artifact.id}
              className="rounded-[20px] border border-border/70 bg-muted/40 p-4"
            >
              <h3 className="flex items-center gap-2 text-xs font-black">
                <Icon className="size-4 text-pink" aria-hidden="true" /> {artifact.title}
              </h3>
              {artifact.caption && (
                <p className="mt-0.5 text-[10px] font-bold text-muted-foreground">
                  {artifact.caption}
                </p>
              )}
              <div className="mt-3">
                <ArtifactView artifact={artifact} />
              </div>
            </article>
          );
        })}
      </div>
    );
  }

  const active = materials.find((entry) => entry.id === activeId) ?? materials[0];
  return (
    <div>
      <div
        className="flex gap-2 overflow-x-auto pb-2"
        role="tablist"
        aria-label="Station materials"
      >
        {materials.map((artifact) => {
          const Icon = ICONS[artifact.kind];
          const selected = artifact.id === active?.id;
          return (
            <button
              key={artifact.id}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={`material-${artifact.id}`}
              onClick={() => setActiveId(artifact.id)}
              className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-black transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pink ${
                selected
                  ? "bg-foreground text-background shadow-md"
                  : "bg-muted text-muted-foreground hover:bg-pink-soft hover:text-foreground"
              }`}
            >
              <Icon className="size-3.5" aria-hidden="true" /> {artifact.title}
            </button>
          );
        })}
      </div>
      {active && (
        <div
          id={`material-${active.id}`}
          role="tabpanel"
          className="mt-2 rounded-[20px] border border-border/70 bg-muted/40 p-3 md:p-4"
        >
          {active.caption && (
            <p className="mb-2 text-[10px] font-bold text-muted-foreground">{active.caption}</p>
          )}
          <ArtifactView artifact={active} />
        </div>
      )}
    </div>
  );
}
