import { useId, useMemo, useState, type ReactNode } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  ChevronDown,
  Eye,
  EyeOff,
  Focus,
  Link2,
  PanelRightClose,
  ScanSearch,
  X,
} from "lucide-react";
import { SYSTEMS } from "../engine/anatomy";
import {
  contextLine,
  getStructure,
  GROUP_FIXES,
  resolveSameSide,
  type Catalog,
  type Structure,
} from "../catalog/catalog";
import { regionPath } from "../catalog/regions";
import { STRUCTURE_TYPE_LABELS } from "../catalog/structure-types";
import { resolveContent } from "../content/resolve";
import type { AnatomyContentRecord } from "../content/schema";
import { SOURCES } from "../content/sources";
import { SECTION_LABELS, TEMPLATES } from "../content/templates";
import {
  contextParts,
  isSelectionVisible,
  selectionStructures,
  structureOpacityOf,
} from "../state/workspace";
import { LabTip } from "./compact-chrome";
import type { PanelProps } from "./types";

export function InfoPanel({
  catalog,
  state,
  actions,
  onCollapse,
  mobile,
}: PanelProps & { onCollapse: () => void; mobile: boolean }) {
  const id = state.selectedId;
  const s = id ? getStructure(catalog, id) : undefined;
  const content = useMemo(() => (s ? resolveContent(catalog, s) : null), [catalog, s]);
  if (!s || !content) return null;
  const { dispatch } = actions;
  const record = content.record;
  const parts = contextParts(catalog, state, s.id);
  const hasGeometry = parts.length > 0;
  const visible = isSelectionVisible(catalog, state, s.id);
  const opacity = structureOpacityOf(catalog, state, s.id);
  const isolated = state.isolation?.kind === "structure" && state.isolation.key === s.id;
  const regionNames = s.regionIds.length
    ? regionPath(catalog.regions.parent, s.regionIds[0]!).map(
        (r) => catalog.regions.nodes.get(r)!.name,
      )
    : [];
  const system = SYSTEMS.find((x) => x.id === s.systems[0]);
  const supplementId = parts.map((i) => catalog.parts[i]!.source).find(Boolean);
  const supplement = supplementId
    ? catalog.supplements.find((x) => x.id === supplementId)
    : undefined;
  const type = record?.type ?? s.type;
  const prev = state.history[state.history.length - 1];
  const prevName = prev ? getStructure(catalog, prev)?.name : undefined;

  return (
    <div className="al-info-inner" aria-labelledby="al-info-title">
      <div className="al-info-head">
        <div className="al-info-toprow">
          <span className="al-eyebrow">{STRUCTURE_TYPE_LABELS[type]}</span>
          <span className="al-info-headbtns">
            {mobile ? (
              <LabTip label="Minimise">
                <button
                  type="button"
                  className="al-icon-btn"
                  onClick={onCollapse}
                  aria-label="Minimise information"
                >
                  <ChevronDown size={19} />
                </button>
              </LabTip>
            ) : (
              <button
                type="button"
                className="al-icon-btn"
                onClick={onCollapse}
                aria-label="Collapse information panel"
                title="Collapse panel"
              >
                <PanelRightClose size={17} />
              </button>
            )}
            <LabTip label="Clear selection" align="end">
              <button
                type="button"
                className="al-icon-btn"
                onClick={() => dispatch({ type: "select", id: null })}
                aria-label="Close and clear selection"
                title="Clear selection"
              >
                <X size={mobile ? 19 : 17} />
              </button>
            </LabTip>
          </span>
        </div>
        <h2 id="al-info-title" className="structure-title">
          {record && content.via === "exact" ? record.name : s.name}
        </h2>
        <div className="al-chips">
          {regionNames.length > 0 && (
            <span className="al-chip">{regionNames.slice(0, 2).join(" · ")}</span>
          )}
          {system && (
            <span className="al-chip">
              <span className="al-system-dot" style={{ background: system.color }} aria-hidden />
              {system.name}
            </span>
          )}
          {(s.laterality === "left" || s.laterality === "right") && (
            <span className="al-chip">{s.laterality === "left" ? "Left side" : "Right side"}</span>
          )}
          {s.laterality === "bilateral" && <span className="al-chip">Both sides</span>}
          {s.laterality === "midline" && <span className="al-chip">Midline</span>}
        </div>
        {prev && prevName && (
          <button type="button" className="al-back" onClick={() => dispatch({ type: "back" })}>
            <ArrowLeft size={14} /> Back to {prevName}
          </button>
        )}
      </div>

      <div className="al-info-scroll">
        {!hasGeometry && (
          <p className="al-banner warn" role="note">
            No 3D representation: this structure is not modelled in the 3D datasets used here. Its
            anatomical information and relationships are still available below.
          </p>
        )}
        {s.kind === "reference" && hasGeometry && (
          <p className="al-banner" role="note">
            Shown in 3D through its modelled components (
            {s.memberIds
              .map((m) => getStructure(catalog, m)?.name.toLowerCase())
              .filter(Boolean)
              .join(", ")}
            ). Parts that are not modelled are listed in the text only.
          </p>
        )}

        {record ? (
          <>
            {content.via === "side" && (
              <p className="al-context-note">
                Information for the {record.name.toLowerCase()} applies to both sides.
              </p>
            )}
            {record.description && <p className="structure-description">{record.description}</p>}
          </>
        ) : (
          <p className="structure-description muted">
            A detailed anatomical description is not yet available for this structure. Its verified
            name, classification and location are shown here, and every exploration tool still
            works.
          </p>
        )}
        {!record && content.overview && (
          <Section title="Brief overview" defaultOpen>
            <p>{content.overview}</p>
            <p className="al-context-note">Source: Human Atlas organ summary.</p>
          </Section>
        )}

        {record &&
          TEMPLATES[record.type].map((key) => {
            const f = record.facts?.[key];
            if (!f) return null;
            return (
              <Section
                key={key}
                title={SECTION_LABELS[key]}
                defaultOpen={key === TEMPLATES[record.type][0]}
              >
                {f.text && <p>{f.text}</p>}
                {f.items && (
                  <ul>
                    {f.items.map((it) => (
                      <li key={it}>{it}</li>
                    ))}
                  </ul>
                )}
              </Section>
            );
          })}

        {record?.relationships && record.relationships.length > 0 && (
          <Section title="Related anatomy" defaultOpen>
            <ul className="al-related">
              {record.relationships.map((r) => (
                <RelatedRow key={r.id} rel={r} self={s} {...{ catalog, state, actions }} />
              ))}
            </ul>
          </Section>
        )}

        <Section title="Clinical relevance">
          <p className="muted">Not available at the moment.</p>
        </Section>

        {content.parent && (
          <Section
            title={`Overview of the ${content.parent.record.name.toLowerCase()} (larger structure)`}
          >
            <p className="al-context-note">
              This describes the {content.parent.record.name.toLowerCase()}, which this structure is
              part of — not this structure specifically.
            </p>
            {content.parent.record.description && <p>{content.parent.record.description}</p>}
            <button
              type="button"
              className="al-link-btn"
              onClick={() => actions.follow(content.parent!.structure.id)}
            >
              Open the {content.parent.record.name.toLowerCase()}
            </button>
          </Section>
        )}

        {s.memberIds.length > 0 && (
          <Section
            title={
              s.kind === "group"
                ? "Included structures"
                : s.kind === "reference"
                  ? "Modelled components"
                  : "Grouped with it in the source data"
            }
          >
            <ul className="al-member-list">
              {s.memberIds.slice(0, 40).map((m) => {
                const ms = getStructure(catalog, m);
                return ms ? (
                  <li key={m}>
                    <button type="button" onClick={() => actions.follow(m)}>
                      {ms.name}
                    </button>
                  </li>
                ) : null;
              })}
            </ul>
            {s.memberIds.length > 40 && (
              <p className="muted">And {s.memberIds.length - 40} more.</p>
            )}
          </Section>
        )}

        {system && (
          <Section title={`System overview · ${system.name}`}>
            <p className="al-context-note">
              General overview of the system — not specific to this structure.
            </p>
            <p>{system.description}</p>
          </Section>
        )}

        <Section title="Sources and references">
          <ul className="al-sources">
            {sourceIdsFor(catalog, s, record).map((sid) => {
              const src = SOURCES[sid];
              if (!src) return null;
              return (
                <li key={sid}>
                  <strong>{src.title}</strong> — {src.detail}{" "}
                  {src.url && (
                    <a href={src.url} target="_blank" rel="noreferrer">
                      Link <ArrowUpRight size={12} />
                    </a>
                  )}
                </li>
              );
            })}
          </ul>
        </Section>

        <Section title="Technical identifiers">
          <dl className="al-tech-list">
            <dt>Canonical ID</dt>
            <dd>{s.id}</dd>
            {s.fmaId && (
              <>
                <dt>FMA ID</dt>
                <dd>{s.fmaId}</dd>
              </>
            )}
            <dt>{supplement ? "Meshes" : "BodyParts3D meshes"}</dt>
            <dd>
              {s.meshIds.length
                ? `${s.meshIds.length} · ${s.meshIds.slice(0, 6).join(", ")}${s.meshIds.length > 6 ? "…" : ""}`
                : "None"}
            </dd>
            <dt>Asset version</dt>
            <dd>{catalog.version}</dd>
            {supplement && (
              <>
                <dt>Geometry source</dt>
                <dd>
                  {supplement.title} ({supplement.license}), registered onto this model
                  {supplement.registration
                    ? ` · median fit ${supplement.registration.holdoutMedianMm} mm`
                    : ""}
                </dd>
              </>
            )}
            {record && (
              <>
                <dt>Content version</dt>
                <dd>{record.contentVersion}</dd>
              </>
            )}
            <dt>Context</dt>
            <dd>{contextLine(catalog, s)}</dd>
          </dl>
          {s.lateralityConflict && (
            <p className="al-context-note">
              The side in the source name does not match the model position, so no side is shown.
            </p>
          )}
          {GROUP_FIXES[s.id] && (
            <p className="al-context-note">Grouping corrected: {GROUP_FIXES[s.id]!.reason}</p>
          )}
        </Section>
      </div>

      <div className="al-info-actions">
        <div className="al-info-btnrow">
          <button
            type="button"
            className="al-action"
            onClick={actions.focusSelected}
            disabled={!hasGeometry || !visible}
            title="Frame this structure in the viewer"
          >
            <ScanSearch size={16} /> Focus
          </button>
          <button
            type="button"
            className="al-action"
            aria-pressed={isolated}
            disabled={!hasGeometry}
            onClick={() =>
              dispatch(
                isolated ? { type: "exitIsolation" } : { type: "isolateStructure", id: s.id },
              )
            }
            title={isolated ? "Return to the surrounding anatomy" : "Show only this structure"}
          >
            <Focus size={16} /> {isolated ? "Exit isolation" : "Isolate"}
          </button>
          <button
            type="button"
            className="al-action"
            aria-pressed={!visible}
            disabled={!hasGeometry}
            onClick={() =>
              dispatch({
                type: "setStructuresHidden",
                ids: selectionStructures(catalog, state, s.id),
                hidden: visible,
              })
            }
            title={visible ? "Hide this structure" : "Show this structure"}
          >
            {visible ? <EyeOff size={16} /> : <Eye size={16} />} {visible ? "Hide" : "Show"}
          </button>
        </div>
        {hasGeometry && s.kind === "structure" && visible && (
          <label className="al-opacity">
            <span>Opacity</span>
            <input
              type="range"
              min={0}
              max={100}
              step={5}
              value={Math.round(opacity * 100)}
              aria-valuetext={`${Math.round(opacity * 100)} percent`}
              onChange={(e) =>
                dispatch({
                  type: "setStructureOpacity",
                  id: s.id,
                  value: Number(e.target.value) / 100,
                })
              }
            />
            <output>{Math.round(opacity * 100)}%</output>
            {state.structureOpacity[s.id] !== undefined && (
              <button
                type="button"
                className="al-link-btn"
                onClick={() => dispatch({ type: "setStructureOpacity", id: s.id, value: null })}
              >
                Reset
              </button>
            )}
          </label>
        )}
      </div>
    </div>
  );
}

/** Sources for the panel: the record's, plus the dataset(s) the structure's meshes come from. */
function sourceIdsFor(catalog: Catalog, s: Structure, record?: AnatomyContentRecord): string[] {
  const fromSupplement = s.parts.some((i) => catalog.parts[i]!.source === "z-anatomy-nerves");
  const fromBase = s.parts.some((i) => !catalog.parts[i]!.source);
  const ids = record
    ? [...record.sourceIds]
    : fromBase || !s.parts.length
      ? ["bodyparts3d", "fma"]
      : [];
  if (fromSupplement && !ids.includes("z-anatomy")) ids.unshift("z-anatomy");
  if (record && !fromBase) return ids.filter((x) => x !== "bodyparts3d" && x !== "fma");
  return ids;
}

function RelatedRow({
  rel,
  self,
  catalog,
  state,
  actions,
}: PanelProps & {
  rel: NonNullable<AnatomyContentRecord["relationships"]>[number];
  self: Structure;
}) {
  const side =
    self.laterality === "left" || self.laterality === "right" ? self.laterality : state.scene?.side;
  const targetId = resolveSameSide(
    catalog,
    rel.targetStructureId,
    side === "left" || side === "right" ? side : undefined,
  );
  const target = getStructure(catalog, targetId);
  if (!target) return null;
  const modelled = contextParts(catalog, state, targetId).length > 0;
  const showing = state.relatedId === targetId;
  return (
    <li>
      <button type="button" className="al-related-main" onClick={() => actions.follow(targetId)}>
        <span className="al-related-name">{target.name}</span>
        <span className="al-related-label">{rel.label}</span>
        <span className="al-related-desc">
          {rel.description}
          {rel.anatomicalContext && <em> · {rel.anatomicalContext}</em>}
        </span>
      </button>
      <span className="al-related-actions">
        {modelled ? (
          <button
            type="button"
            className="al-link-btn"
            aria-pressed={showing}
            onClick={() => actions.showRelationship(showing ? null : targetId)}
            title="Highlight both structures together"
          >
            <Link2 size={13} /> {showing ? "Hide relationship" : "Show relationship"}
          </button>
        ) : (
          <span className="al-chip muted">No 3D model</span>
        )}
      </span>
    </li>
  );
}

function Section({
  title,
  children,
  defaultOpen = false,
}: {
  title: string;
  children: ReactNode;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const id = useId();
  return (
    <section className="al-section" data-open={open}>
      <h3>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen((o) => !o)}
        >
          {title}
          <ChevronDown size={15} aria-hidden />
        </button>
      </h3>
      <div id={id} role="region" aria-label={title} hidden={!open} className="al-section-body">
        {children}
      </div>
    </section>
  );
}
