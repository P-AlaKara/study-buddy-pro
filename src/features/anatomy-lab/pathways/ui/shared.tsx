import type { CSSProperties, ReactNode } from "react";
import { CheckCircle2, Circle, CircleDot, type LucideIcon } from "lucide-react";
import type { Status } from "../progress/model";
import { STATUS_LABEL } from "../progress/model";
import type { PublicationStatus, StageKey } from "../schema";

/**
 * Show a small "Preview" pill on modules that are usable but not yet published (draft content
 * awaiting medical review). One switch, so the product can decide how visible this is.
 */
export const SHOW_PREVIEW_BADGES = true;

/** Stage accents (light pages). Anatomical structures are never recoloured by stage. */
export const STAGE_ACCENT: Record<StageKey, { soft: string; strong: string; ink: string }> = {
  discover: {
    soft: "var(--lavender-soft)",
    strong: "var(--lavender)",
    ink: "oklch(0.42 0.11 300)",
  },
  interact: { soft: "var(--blue-soft)", strong: "var(--blue)", ink: "oklch(0.42 0.09 235)" },
  apply: {
    soft: "color-mix(in oklab, var(--peach) 38%, white)",
    strong: "var(--peach)",
    ink: "oklch(0.45 0.1 40)",
  },
  test: { soft: "var(--mint-soft)", strong: "var(--mint)", ink: "oklch(0.42 0.09 160)" },
};

export function accentStyle(stage: StageKey): CSSProperties {
  const a = STAGE_ACCENT[stage];
  return {
    "--stage-soft": a.soft,
    "--stage-strong": a.strong,
    "--stage-ink": a.ink,
  } as CSSProperties;
}

const STATUS_ICON: Record<Status, LucideIcon> = {
  "not-started": Circle,
  "in-progress": CircleDot,
  completed: CheckCircle2,
};

/** Status with an icon AND text, so it never depends on colour alone. */
export function StatusBadge({ status, className = "" }: { status: Status; className?: string }) {
  const Icon = STATUS_ICON[status];
  const tone =
    status === "completed"
      ? "bg-mint-soft text-[oklch(0.38_0.09_160)]"
      : status === "in-progress"
        ? "bg-blue-soft text-[oklch(0.4_0.09_235)]"
        : "bg-muted text-muted-foreground";
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-black uppercase tracking-wide ${tone} ${className}`}
    >
      <Icon size={13} strokeWidth={2.6} aria-hidden />
      {STATUS_LABEL[status]}
    </span>
  );
}

export function PublicationPill({ status }: { status: PublicationStatus }) {
  if (status === "published") return null;
  if (status === "planned")
    return (
      <span className="rounded-full border border-dashed border-border bg-card px-2.5 py-1 text-[11px] font-black uppercase tracking-wide text-muted-foreground">
        Planned
      </span>
    );
  if (!SHOW_PREVIEW_BADGES) return null;
  return (
    <span
      className="rounded-full bg-yellow-soft px-2.5 py-1 text-[11px] font-black uppercase tracking-wide text-[oklch(0.42_0.08_80)]"
      title="Usable now; its anatomy content is still being reviewed."
    >
      Preview
    </span>
  );
}

export function SectionTitle({ eyebrow, children }: { eyebrow?: string; children: ReactNode }) {
  return (
    <div>
      {eyebrow && (
        <div className="text-xs font-black uppercase tracking-wider text-ink-soft">{eyebrow}</div>
      )}
      <h2 className="mt-1 font-display text-2xl font-black md:text-3xl">{children}</h2>
    </div>
  );
}

/** Thin, labelled progress bar (text carries the meaning; the bar is decorative). */
export function CountBar({ done, total, label }: { done: number; total: number; label: string }) {
  const pct = total ? Math.round((done / total) * 100) : 0;
  return (
    <div>
      <div className="flex items-center justify-between text-xs font-bold text-ink-soft">
        <span>{label}</span>
        <span>
          {done} of {total}
        </span>
      </div>
      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted" aria-hidden>
        <div className="h-full rounded-full progress-gradient" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
