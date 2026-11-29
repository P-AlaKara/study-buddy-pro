import { ArrowUpRight, Info, Ruler, TriangleAlert, X } from "lucide-react";
import { useEffect, useRef } from "react";
import {
  annotationName,
  annotationsOf,
  assetOf,
  getAnnotation,
  getFeature,
  getTopic,
  SPECIMEN_LIST,
} from "../content";
import { LICENCES } from "../licences";
import { attributionText } from "../policy";
import type { AnnotationDef, BasisOf, SpecimenDef } from "../schema";

const BASIS: Record<BasisOf, string> = {
  "source-stated": "stated by the source",
  observed: "by appearance; not stated by the source",
  "not-stated": "not stated by the source",
};

function Fact({
  label,
  value,
  basis,
}: {
  label: string;
  value: string;
  basis?: BasisOf | undefined;
}) {
  return (
    <>
      <dt>{label}</dt>
      <dd>
        {value}
        {basis && basis !== "not-stated" && <span className="hl-basis"> ({BASIS[basis]})</span>}
      </dd>
    </>
  );
}

/** Specimen record: what it is, how it was prepared, and what it can and cannot show. */
export function SpecimenInfo({
  specimen: s,
  selected,
  onSelect,
  onOpenTopic,
}: {
  specimen: SpecimenDef;
  selected: AnnotationDef | null;
  onSelect: (id: string | null) => void;
  onOpenTopic?: (topicId: string) => void;
}) {
  const anns = annotationsOf(s.id);
  return (
    <div>
      {selected && <StructureCard annotation={selected} onSelect={onSelect} />}
      <p className="al-eyebrow">Specimen</p>
      <h2 className="hl-h2">{s.title}</h2>
      <div className="hl-chips" aria-label="Topics">
        {s.topicIds.map((t) => (
          <button key={t} type="button" className="hl-chip" onClick={() => onOpenTopic?.(t)}>
            {getTopic(t)?.title ?? t}
          </button>
        ))}
      </div>
      <p className="hl-text" style={{ marginTop: 10 }}>
        {s.description}
      </p>
      {!anns.length && (
        <p className="hl-note">
          <Info size={15} aria-hidden />
          <span>
            No annotations for this specimen yet — explore it freely or use it for recognition
            practice.
          </span>
        </p>
      )}
      <h3 className="hl-h3">Preparation</h3>
      <dl className="hl-facts">
        <Fact label="Organ" value={s.organ.name ?? "Not stated"} basis={s.organ.basis} />
        <Fact label="Species" value={s.species.name} basis={s.species.basis} />
        <Fact label="Stain" value={s.stain.name} basis={s.stain.basis} />
        <Fact label="Preparation" value={s.preparation} />
        {s.orientation && <Fact label="Orientation" value={s.orientation} />}
        <Fact
          label="Magnification"
          value={
            s.magnification ? `${s.magnification.total}× (objective × eyepiece)` : "Not stated"
          }
          basis={s.magnification?.basis}
        />
      </dl>
      <p className="hl-note">
        <Ruler size={15} aria-hidden />
        <span>
          {s.calibration
            ? `Calibrated: ${s.calibration.micronsPerPixel} µm per pixel.`
            : "No verified calibration: the viewer reports digital zoom only, and no scale bar is drawn. Digital zoom is not microscope magnification."}
        </span>
      </p>
      {s.limitations.length > 0 && (
        <>
          <h3 className="hl-h3">Limitations of this image</h3>
          <ul className="hl-list">
            {s.limitations.map((l) => (
              <li key={l}>{l}</li>
            ))}
          </ul>
        </>
      )}
      <h3 className="hl-h3">Source</h3>
      <SourceCredit specimen={s} revealTitle />
    </div>
  );
}

export function StructureCard({
  annotation: an,
  onSelect,
}: {
  annotation: AnnotationDef;
  onSelect: (id: string | null) => void;
}) {
  const f = getFeature(an.featureId);
  return (
    <section className="hl-card selected" aria-label="Selected structure">
      <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
        <div>
          <p className="al-eyebrow">Selected structure</p>
          <h3 className="hl-h2" style={{ fontSize: 16 }}>
            {annotationName(an)}
          </h3>
        </div>
        <button
          type="button"
          className="al-icon-btn sm"
          aria-label="Clear selection"
          onClick={() => onSelect(null)}
        >
          <X size={15} />
        </button>
      </div>
      <p className="hl-text">{an.description}</p>
      {f && f.name !== annotationName(an) && (
        <p className="hl-text">
          <strong>{f.name}.</strong> {f.description}
        </p>
      )}
      {f && f.name === annotationName(an) && <p className="hl-text">{f.description}</p>}
      {f?.function && (
        <p className="hl-text">
          <strong>Function.</strong> {f.function}
        </p>
      )}
      {!!an.neighbours?.length && (
        <>
          <p className="al-eyebrow" style={{ marginTop: 6 }}>
            Related nearby
          </p>
          <div className="hl-chips" style={{ marginTop: 6 }}>
            {an.neighbours.map((id) => {
              const n = getAnnotation(id);
              return n ? (
                <button key={id} type="button" className="hl-chip" onClick={() => onSelect(id)}>
                  {annotationName(n)}
                </button>
              ) : null;
            })}
          </div>
        </>
      )}
    </section>
  );
}

export function SourceCredit({
  specimen,
  revealTitle,
}: {
  specimen: SpecimenDef;
  revealTitle: boolean;
}) {
  const a = assetOf(specimen);
  const l = LICENCES[a.licence];
  return (
    <div className="hl-text" style={{ fontSize: 12.5 }}>
      <p style={{ margin: 0 }}>{attributionText(a, revealTitle)}</p>
      {revealTitle ? (
        <p style={{ margin: "4px 0 0" }}>
          <a className="al-link-btn" href={a.source.pageUrl} target="_blank" rel="noreferrer">
            Source page <ArrowUpRight size={13} />
          </a>{" "}
          {l?.url && (
            <a className="al-link-btn" href={l.url} target="_blank" rel="noreferrer">
              Licence <ArrowUpRight size={13} />
            </a>
          )}
        </p>
      ) : (
        <p className="hl-basis" style={{ margin: "4px 0 0" }}>
          The image title and source link name the tissue, so they appear after you answer.
        </p>
      )}
      {revealTitle && (
        <p className="hl-basis" style={{ margin: "4px 0 0" }}>
          {a.modifications}
        </p>
      )}
    </div>
  );
}

/** All media credits (required by CC BY / BY-SA; given for CC0 too). */
export function CreditsPanel({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.focus();
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <>
      <button type="button" className="al-scrim" aria-label="Close credits" onClick={onClose} />
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label="Sources and credits"
        className="hl-right al-panel"
        style={{ zIndex: 40, outline: "none" }}
      >
        <div className="hl-panel-head">
          <p className="al-eyebrow">Sources &amp; credits</p>
          <button type="button" className="al-icon-btn sm" aria-label="Close" onClick={onClose}>
            <X size={15} />
          </button>
        </div>
        <div className="hl-scroll">
          <p className="hl-text">
            Every micrograph is used under its own licence, checked on its source page. Medley only
            resizes and re-encodes images (and crops away eyepiece surrounds where noted); colours
            are never altered. Annotations, descriptions and activities are Medley’s.
          </p>
          <p className="hl-note">
            <TriangleAlert size={15} aria-hidden />
            <span>
              Educational use only — not a diagnostic or pathology tool, and not a substitute for
              laboratory teaching.
            </span>
          </p>
          {SPECIMEN_LIST.map((s) => (
            <div key={s.id} className="hl-card">
              <strong style={{ fontSize: 13 }}>{s.title}</strong>
              <SourceCredit specimen={s} revealTitle />
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
