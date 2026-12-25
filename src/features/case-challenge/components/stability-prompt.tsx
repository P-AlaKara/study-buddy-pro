import { useId, type CSSProperties } from "react";
import { ArrowRight, X } from "lucide-react";
import { categoryMeta } from "./case-constants.js";
import { DrAmbrose } from "./dr-ambrose.js";
import type { StabilityView } from "./use-stability-alert.js";

/**
 * Dr. Ambrose's prompt beside the vitals while the patient is unstable. It
 * asks the student to reprioritise and offers a shortcut to the Management
 * options; it never names a diagnosis or a treatment, never acts, and costs
 * nothing (unlike a hint). Hiding it leaves the "Patient unstable" status on
 * the monitor; it comes back only when the situation changes.
 */
export function StabilityPrompt({
  guidance,
  onViewTreatments,
  onHide,
  className = "",
}: {
  guidance: NonNullable<StabilityView["guidance"]>;
  onViewTreatments: () => void;
  onHide: () => void;
  className?: string;
}) {
  const titleId = useId();
  const treat = categoryMeta.treat;
  const TreatIcon = treat.icon;
  return (
    <div
      // A new situation replays the entrance; the same one stays put.
      key={guidance.key}
      className={`case-stability-prompt ${className}`}
      role="group"
      aria-labelledby={titleId}
    >
      <DrAmbrose expression="concerned" variant="logo" className="case-stability-prompt-avatar" />
      <div className="min-w-0 flex-1">
        <p id={titleId} className="case-stability-prompt-title">
          {guidance.title}
        </p>
        <p className="case-stability-prompt-body">{guidance.body}</p>
        <button
          type="button"
          onClick={onViewTreatments}
          className="case-stability-prompt-action"
          style={
            {
              "--cat-pastel": treat.pastel,
              "--cat-ink": treat.ink,
            } as CSSProperties
          }
        >
          <TreatIcon className="size-3.5" />
          View treatments
          <ArrowRight className="size-3.5" />
        </button>
      </div>
      <button
        type="button"
        onClick={onHide}
        className="case-stability-prompt-hide"
        aria-label="Hide this prompt"
      >
        <X className="size-3.5" />
      </button>
    </div>
  );
}
