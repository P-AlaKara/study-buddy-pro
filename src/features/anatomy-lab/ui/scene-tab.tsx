import { useMemo, useState } from "react";
import { ChevronRight, Eye, EyeOff, Focus, RotateCcw } from "lucide-react";
import { SYSTEMS, type SystemId } from "../engine/anatomy";
import { structuresInParts } from "../catalog/catalog";
import { normalise } from "../catalog/search";
import {
  groupOpacityOf,
  isGroupHidden,
  isStructureVisible,
  scenePartSet,
  structureOpacityOf,
} from "../state/workspace";
import { GROUP_LABELS, type PanelProps } from "./types";

/**
 * The anatomy currently loaded in the viewport, grouped by layer. Every control here dispatches the
 * same workspace actions as the viewer and the information panel, so they cannot drift apart.
 */
export function SceneTab({ catalog, state, actions }: PanelProps) {
  const [filter, setFilter] = useState("");
  const [open, setOpen] = useState<Set<SystemId>>(new Set());
  const [limits, setLimits] = useState<Record<string, number>>({});
  const { dispatch } = actions;

  const groups = useMemo(() => {
    const byGroup = new Map<SystemId, string[]>();
    const parts = scenePartSet(state);
    for (const id of structuresInParts(catalog, parts)) {
      const s = catalog.structures.get(id);
      if (!s) continue;
      const g = catalog.parts[s.parts[0]!]!.system;
      byGroup.set(g, [...(byGroup.get(g) ?? []), id]);
    }
    return SYSTEMS.filter((s) => byGroup.has(s.id)).map((s) => ({
      id: s.id,
      color: s.color,
      ids: byGroup
        .get(s.id)!
        .sort((a, b) =>
          catalog.structures.get(a)!.name.localeCompare(catalog.structures.get(b)!.name),
        ),
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only the scene and its additions matter
  }, [catalog, state.scene, state.extraParts]);

  if (!state.scene)
    return (
      <p className="al-empty">
        Nothing is loaded yet. Choose a region on the body map, a system, or search for a structure.
      </p>
    );

  const q = normalise(filter);
  const anyHidden =
    state.hiddenGroups.length > 0 || Object.values(state.visibility).some((v) => !v);
  const anyOpacity =
    Object.keys(state.groupOpacity).length > 0 || Object.keys(state.structureOpacity).length > 0;

  return (
    <div className="al-scene">
      <div className="al-scene-head">
        <div>
          <div className="al-eyebrow">Current scene</div>
          <strong>{state.scene.label}</strong>
        </div>
      </div>
      {state.isolation && (
        <div className="al-banner" role="status">
          <span>
            Isolated: <strong>{state.isolation.label}</strong>
          </span>
          <button
            type="button"
            className="al-link-btn"
            onClick={() => dispatch({ type: "exitIsolation" })}
          >
            Exit isolation
          </button>
        </div>
      )}
      <div className="al-search-field compact">
        <input
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          placeholder="Filter this scene…"
          aria-label="Filter structures in the current scene"
          type="search"
        />
      </div>
      {(anyHidden || anyOpacity) && (
        <div className="al-scene-actions">
          {anyHidden && (
            <button
              type="button"
              className="al-link-btn"
              onClick={() => dispatch({ type: "showAll" })}
            >
              <Eye size={14} /> Show all hidden
            </button>
          )}
          {anyOpacity && (
            <button
              type="button"
              className="al-link-btn"
              onClick={() => dispatch({ type: "resetOpacity" })}
            >
              <RotateCcw size={14} /> Reset opacity
            </button>
          )}
        </div>
      )}
      {groups.map((g) => {
        const hidden = isGroupHidden(state, g.id);
        const opacity = groupOpacityOf(state, g.id);
        const ids = q
          ? g.ids.filter((id) => normalise(catalog.structures.get(id)!.name).includes(q))
          : g.ids;
        if (q && ids.length === 0) return null;
        const expanded = open.has(g.id) || !!q;
        const limit = limits[g.id] ?? 60;
        const label = GROUP_LABELS[g.id];
        return (
          <div key={g.id} className="al-group" data-hidden={hidden}>
            <div className="al-group-row">
              <button
                type="button"
                className="al-tree-toggle"
                aria-expanded={expanded}
                aria-label={`${expanded ? "Collapse" : "Expand"} ${label}`}
                onClick={() =>
                  setOpen((o) => {
                    const n = new Set(o);
                    if (n.has(g.id)) n.delete(g.id);
                    else n.add(g.id);
                    return n;
                  })
                }
              >
                <ChevronRight
                  size={15}
                  style={{ transform: expanded ? "rotate(90deg)" : undefined }}
                />
              </button>
              <span className="al-system-dot" style={{ background: g.color }} aria-hidden />
              <span className="al-group-name">
                {label}
                <small>
                  {hidden
                    ? "Hidden"
                    : opacity < 1
                      ? `${Math.round(opacity * 100)}% opacity`
                      : `${g.ids.length} structures`}
                </small>
              </span>
              <button
                type="button"
                className="al-icon-btn"
                aria-pressed={!hidden}
                aria-label={`${hidden ? "Show" : "Hide"} ${label.toLowerCase()}`}
                title={hidden ? "Show group" : "Hide group"}
                onClick={() => dispatch({ type: "setGroupHidden", group: g.id, hidden: !hidden })}
              >
                {hidden ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
              <button
                type="button"
                className="al-icon-btn"
                aria-label={`Isolate ${label.toLowerCase()}`}
                title="Isolate this group"
                onClick={() => dispatch({ type: "isolateGroup", group: g.id, label })}
              >
                <Focus size={16} />
              </button>
            </div>
            <label className="al-opacity" data-disabled={hidden}>
              <span className="sr-only">{label} opacity</span>
              <input
                type="range"
                min={0}
                max={100}
                step={5}
                value={Math.round(opacity * 100)}
                disabled={hidden}
                aria-valuetext={`${Math.round(opacity * 100)} percent`}
                onChange={(e) =>
                  dispatch({
                    type: "setGroupOpacity",
                    group: g.id,
                    value: Number(e.target.value) / 100,
                  })
                }
              />
              <output>{Math.round(opacity * 100)}%</output>
            </label>
            {expanded && (
              <ul className="al-structure-list">
                {ids.slice(0, limit).map((id) => {
                  const s = catalog.structures.get(id)!;
                  const visible = isStructureVisible(catalog, state, id);
                  const o = structureOpacityOf(catalog, state, id);
                  const own = state.structureOpacity[id] !== undefined;
                  const selected = state.selectedId === id;
                  return (
                    <li key={id} data-selected={selected} data-hidden={!visible}>
                      <div className="al-structure-row">
                        <button
                          type="button"
                          className="al-structure-name"
                          aria-current={selected ? "true" : undefined}
                          onClick={() => actions.choose(id, { focus: true, pushHistory: true })}
                        >
                          {s.name}
                          <small>
                            {!visible
                              ? "Hidden"
                              : o < 1
                                ? `${Math.round(o * 100)}%${own ? " · custom" : ""}`
                                : ""}
                          </small>
                        </button>
                        <button
                          type="button"
                          className="al-icon-btn sm"
                          aria-pressed={visible}
                          aria-label={`${visible ? "Hide" : "Show"} ${s.name}`}
                          title={visible ? "Hide" : "Show"}
                          onClick={() =>
                            dispatch({ type: "setStructureHidden", id, hidden: visible })
                          }
                        >
                          {visible ? <Eye size={14} /> : <EyeOff size={14} />}
                        </button>
                      </div>
                      {selected && visible && (
                        <label className="al-opacity inset">
                          <span className="sr-only">{s.name} opacity</span>
                          <input
                            type="range"
                            min={0}
                            max={100}
                            step={5}
                            value={Math.round(o * 100)}
                            aria-valuetext={`${Math.round(o * 100)} percent`}
                            onChange={(e) =>
                              dispatch({
                                type: "setStructureOpacity",
                                id,
                                value: Number(e.target.value) / 100,
                              })
                            }
                          />
                          <output>{Math.round(o * 100)}%</output>
                          {own && (
                            <button
                              type="button"
                              className="al-link-btn"
                              onClick={() =>
                                dispatch({ type: "setStructureOpacity", id, value: null })
                              }
                            >
                              Use group
                            </button>
                          )}
                        </label>
                      )}
                    </li>
                  );
                })}
                {ids.length > limit && (
                  <li>
                    <button
                      type="button"
                      className="al-link-btn"
                      onClick={() => setLimits((l) => ({ ...l, [g.id]: limit + 120 }))}
                    >
                      Show more ({ids.length - limit} remaining)
                    </button>
                  </li>
                )}
              </ul>
            )}
          </div>
        );
      })}
      <details className="al-tech">
        <summary>Technical details</summary>
        <p>
          {scenePartSet(state).size.toLocaleString()} source meshes in this scene · dataset{" "}
          {catalog.version}
        </p>
      </details>
    </div>
  );
}
