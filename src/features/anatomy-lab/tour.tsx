import { useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Compass,
  Hand,
  Layers3,
  Map,
  MousePointerClick,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";

import { markTourSeen } from "./tour-storage";

type Step = {
  icon: typeof Compass;
  title: string;
  body: string;
};

const BASE_STEPS: Step[] = [
  {
    icon: Map,
    title: "Start anywhere",
    body: "Pick a region on the body map, browse by system, or search any structure by name — including common synonyms like “kneecap”.",
  },
  {
    icon: MousePointerClick,
    title: "Explore in 3D",
    body: "Drag to orbit, pinch or scroll to zoom, and tap a structure to select it. Selecting never moves the camera — use Focus when you want to frame it.",
  },
  {
    icon: Layers3,
    title: "Peel back the layers",
    body: "The Scene tab lists everything on screen. Hide groups, fade muscles to see vessels beneath, or isolate a structure and return to its context.",
  },
  {
    icon: Compass,
    title: "Separate and inspect",
    body: "Switch between assembled anatomy, a spatial explosion that keeps structures in arrangement, and a component inventory for close inspection.",
  },
  {
    icon: Sparkles,
    title: "Follow relationships",
    body: "The information panel links related anatomy. Follow a link to move between neighbouring structures, or show the relationship in 3D.",
  },
];

/** Phones and tablets: where navigation and the tools live in the compact layout. */
const COMPACT_STEP: Step = {
  icon: Hand,
  title: "Find your way",
  body: "Tap the title at the top to browse regions and systems or search. Icons on the right control the view: press and hold any icon to see what it does, and ⋯ holds the rest.",
};

/** First-run walkthrough. Only the "seen" flag is stored — no learning progress is recorded. */
export function AnatomyTour({
  open,
  onClose,
  compact = false,
}: {
  open: boolean;
  onClose: () => void;
  compact?: boolean;
}) {
  const [step, setStep] = useState(0);
  if (!open) return null;
  const STEPS = compact ? [...BASE_STEPS, COMPACT_STEP] : BASE_STEPS;
  const finish = () => {
    markTourSeen();
    setStep(0);
    onClose();
  };
  const current = STEPS[step];
  if (!current) return null;
  const Icon = current.icon;
  const last = step === STEPS.length - 1;

  return (
    <div
      className="absolute inset-0 z-[60] flex items-end justify-center bg-black/40 p-4 sm:items-center"
      role="dialog"
      aria-modal="true"
      aria-labelledby="al-tour-title"
      onClick={finish}
      onKeyDown={(e) => {
        if (e.key === "Escape") finish();
      }}
    >
      <div
        className="w-full max-w-sm rounded-[24px] border border-border bg-card p-6 text-foreground shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-lavender-soft text-foreground">
            <Icon size={22} strokeWidth={2.2} />
          </span>
          <div className="flex gap-1.5" aria-label={`Step ${step + 1} of ${STEPS.length}`}>
            {STEPS.map((_, i) => (
              <span
                key={i}
                className={`h-1.5 rounded-full transition-all ${i === step ? "w-5 bg-primary" : "w-1.5 bg-border"}`}
              />
            ))}
          </div>
        </div>
        <h2 id="al-tour-title" className="mt-4 font-display text-xl font-black">
          {current.title}
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{current.body}</p>
        <div className="mt-6 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={finish}
            className="text-xs font-extrabold text-muted-foreground hover:text-foreground"
          >
            Skip tour
          </button>
          <div className="flex items-center gap-2">
            {step > 0 && (
              <Button variant="ghost" size="sm" onClick={() => setStep((s) => s - 1)}>
                <ChevronLeft size={16} /> Back
              </Button>
            )}
            <Button size="sm" autoFocus onClick={() => (last ? finish() : setStep((s) => s + 1))}>
              {last ? "Start exploring" : "Next"}
              {!last && <ChevronRight size={16} />}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
