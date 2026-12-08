import { useEffect, useRef, useState, type CSSProperties } from "react";
import { OctagonAlert } from "lucide-react";
import type { GameState } from "../engine.js";
import type { PatientExpression } from "../schema.js";
import type { StabilityLevel } from "../stability.js";
import { TypingDots } from "./case-ui.js";
import type { WardImage } from "./patient-media.js";
import type { StageFraming } from "./use-stage-framing.js";

/**
 * The hospital ward filling the whole encounter viewport: one static,
 * pre-rendered image underneath everything clinical. Depth comes from the
 * cheap CSS layers in `.case-ward-*` (ambient light, window glow, vignette),
 * never from filters on the image itself, so the patient and bed keep their
 * detail. The layer is inert to the pointer; only the floating UI above it
 * receives events.
 *
 * On desktop the CSS focal point frames the image. Below `lg` the encounter
 * passes `framing` (see `use-stage-framing.ts`), which sizes and places the
 * image so the patient sits in the middle of the free stage.
 */
export function WardBackdrop({
  image,
  framing = null,
}: {
  image: WardImage;
  framing?: StageFraming | null;
}) {
  const imageRef = useRef<HTMLImageElement>(null);
  // Tracks which source has decoded, so switching to the other ward image
  // fades that one in too rather than inheriting the previous "loaded".
  const [loadedSrc, setLoadedSrc] = useState<string | null>(null);
  const loaded = loadedSrc === image.src;

  // A cached (or server-rendered) image can finish before React attaches
  // `onLoad`, so also check `complete` once mounted. A failed load keeps the
  // image hidden and leaves the soft gradient behind it.
  useEffect(() => {
    const node = imageRef.current;
    if (node?.complete && node.naturalWidth > 0) setLoadedSrc(image.src);
  }, [image.src]);

  const focal = {
    "--ward-x": `${image.focus.x}%`,
    "--ward-y": `${image.focus.y}%`,
    "--ward-phone-x": `${image.phoneFocusX}%`,
  } as CSSProperties;

  return (
    <div
      className="case-ward"
      style={focal}
      data-loaded={loaded ? "true" : "false"}
      role="img"
      aria-label={image.alt}
    >
      <img
        key={image.id}
        ref={imageRef}
        src={image.src}
        srcSet={image.srcSet}
        // Phones show a cropped, enlarged slice of a landscape render, so ask
        // for the widest file there.
        sizes="(max-width: 63.99rem) 230vh, 100vw"
        width={image.width}
        height={image.height}
        alt=""
        className="case-ward-image"
        style={framing?.image}
        data-framed={framing ? (framing.settled ? "settled" : "initial") : undefined}
        loading="eager"
        decoding="async"
        fetchPriority="high"
        draggable={false}
        onLoad={() => setLoadedSrc(image.src)}
      />
      <div className="case-ward-light" aria-hidden="true" />
      <div className="case-ward-vignette" aria-hidden="true" />
    </div>
  );
}

const DISTRESS: ReadonlySet<PatientExpression> = new Set([
  "in_pain",
  "anxious",
  "struggling_to_breathe",
  "drowsy",
]);

/**
 * Live status chips over the patient: instability and speech. While the
 * patient is unstable a "Patient unstable" chip sits here, where the student's
 * eye is during history-taking and investigations; it ripples (the `cue`)
 * when they first become unstable or get worse, then stays still. (Phones
 * show speech in the latest-response card instead of the "Speaking" chip.)
 */
export function PatientStatusChips({
  game,
  typing,
  level,
  cue,
}: {
  game: GameState;
  typing: boolean;
  level: StabilityLevel;
  cue: number | null;
}) {
  const critical = level === "critical";
  if (!critical && !typing) return null;
  const distress = DISTRESS.has(game.patientExpression)
    ? game.patientExpression.replaceAll("_", " ")
    : null;

  return (
    <div className="case-status-chips flex flex-wrap items-center justify-center gap-2">
      {critical && (
        <span className="case-hud-chip case-unstable-chip inline-flex">
          {cue !== null && (
            <span key={cue} className="case-unstable-chip-ping" aria-hidden="true" />
          )}
          <OctagonAlert className="size-3.5 shrink-0" aria-hidden="true" />
          Patient unstable
          {distress && <span className="case-unstable-chip-detail">· {distress}</span>}
        </span>
      )}
      {typing && (
        <span className="case-hud-chip case-speaking-chip inline-flex text-[var(--case-blue-ink)]">
          Speaking <TypingDots />
        </span>
      )}
    </div>
  );
}
