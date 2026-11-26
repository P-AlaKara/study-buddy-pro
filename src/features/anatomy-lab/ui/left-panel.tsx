import { useDeferredValue, useEffect, useMemo, useState, type RefObject } from "react";
import { ChevronRight, PanelLeftClose, Search, X } from "lucide-react";
import { SYSTEMS, type SystemId } from "../engine/anatomy";
import { contextLine, getStructure, structuresInParts, type Catalog } from "../catalog/catalog";
import { isLateralRegion, REGION_TREE, type RegionNode } from "../catalog/regions";
import { search, type SearchHit, type SearchIndex } from "../catalog/search";
import { STRUCTURE_TYPE_LABELS } from "../catalog/structure-types";
import { QUICK_ORGANS, QUICK_REGIONS } from "../state/scenes";
import { SceneTab } from "./scene-tab";
import type { PanelProps } from "./types";

export type LeftTab = "regions" | "systems" | "scene";

export function LeftPanel({
  catalog,
  state,
  actions,
  index,
  tab,
  setTab,
  query,
  setQuery,
  searchRef,
  onCollapse,
  mobile,
}: PanelProps & {
  index: SearchIndex | null;
  tab: LeftTab;
  setTab: (t: LeftTab) => void;
  query: string;
  setQuery: (q: string) => void;
  searchRef: RefObject<HTMLInputElement | null>;
  onCollapse: () => void;
  mobile: boolean;
}) {
  return (
    <div className="al-left-inner">
      <div className="al-panel-head">
        <span>Explore anatomy</span>
        <button
          type="button"
          className="al-icon-btn"
          onClick={onCollapse}
          aria-label={mobile ? "Close navigation" : "Collapse navigation panel"}
          title={mobile ? "Close" : "Collapse panel"}
        >
          {mobile ? <X size={18} /> : <PanelLeftClose size={18} />}
        </button>
      </div>
      <div className="al-search-field">
        <Search size={16} aria-hidden />
        <input
          ref={searchRef}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape") setQuery("");
          }}
          placeholder="Search structures, regions, systems…"
          aria-label="Search anatomy"
          type="search"
        />
        {query ? (
          <button
            type="button"
            onClick={() => setQuery("")}
            aria-label="Clear search"
            className="al-icon-btn sm"
          >
            <X size={15} />
          </button>
        ) : (
          <kbd aria-hidden>/</kbd>
        )}
      </div>

      {query.trim() ? (
        <SearchResults
          catalog={catalog}
          index={index}
          query={query}
          actions={actions}
          state={state}
          onBrowse={() => {
            setQuery("");
            setTab("regions");
          }}
        />
      ) : (
        <>
          <div className="al-tabs" role="tablist" aria-label="Navigation">
            {(["regions", "systems", "scene"] as const).map((t) => (
              <button
                key={t}
                type="button"
                role="tab"
                id={`al-tab-${t}`}
                aria-selected={tab === t}
                aria-controls={`al-tabpanel-${t}`}
                onClick={() => setTab(t)}
              >
                {t === "regions" ? "Regions" : t === "systems" ? "Systems" : "Scene"}
                {t === "scene" && state.scene && (
                  <span className="al-tab-dot" aria-label="(loaded)" />
                )}
              </button>
            ))}
          </div>
          <div
            className="al-tabpanel"
            role="tabpanel"
            id={`al-tabpanel-${tab}`}
            aria-labelledby={`al-tab-${tab}`}
          >
            {tab === "regions" && <RegionsTab catalog={catalog} state={state} actions={actions} />}
            {tab === "systems" && <SystemsTab catalog={catalog} state={state} actions={actions} />}
            {tab === "scene" && <SceneTab catalog={catalog} state={state} actions={actions} />}
          </div>
        </>
      )}
    </div>
  );
}

// ------------------------------------------------------------------------------- search

function SearchResults({
  catalog,
  index,
  query,
  actions,
  state,
  onBrowse,
}: PanelProps & { index: SearchIndex | null; query: string; onBrowse: () => void }) {
  const deferred = useDeferredValue(query);
  const hits = useMemo(
    () => (index ? search(index, catalog, deferred) : []),
    [index, catalog, deferred],
  );
  const choose = (hit: SearchHit) => {
    const e = hit.entry;
    if (e.kind === "region") actions.openRegion(e.id);
    else if (e.kind === "system") actions.openSystem(e.id as SystemId);
    else actions.choose(e.id, { focus: true, pushHistory: true });
  };
  if (!index) return <p className="al-empty">Preparing the search index…</p>;
  if (hits.length === 0)
    return (
      <div className="al-empty" role="status">
        <p>
          <strong>No matching anatomical structure found.</strong>
        </p>
        <p>
          Try another name — for example the Latin or common name (“kneecap” or “patella”) — or
          browse the regions and systems instead.
        </p>
        <button type="button" className="al-link-btn" onClick={onBrowse}>
          Browse regions
        </button>
      </div>
    );
  return (
    <div className="al-results" role="listbox" aria-label={`${hits.length} search results`}>
      {hits.map((hit) => (
        <SearchRow
          key={`${hit.entry.kind}:${hit.entry.id}`}
          catalog={catalog}
          hit={hit}
          active={state.selectedId === hit.entry.id}
          onChoose={() => choose(hit)}
        />
      ))}
    </div>
  );
}

function SearchRow({
  catalog,
  hit,
  active,
  onChoose,
}: {
  catalog: Catalog;
  hit: SearchHit;
  active: boolean;
  onChoose: () => void;
}) {
  const e = hit.entry;
  let meta = "";
  let side: string | undefined;
  let note: string | undefined;
  if (e.kind === "region") {
    const parent = catalog.regions.parent.get(e.id);
    meta = ["Anatomical region", parent ? catalog.regions.nodes.get(parent)?.name : undefined]
      .filter(Boolean)
      .join(" · ");
  } else if (e.kind === "system") meta = "Body system";
  else {
    const s = getStructure(catalog, e.id);
    if (s) {
      meta = contextLine(catalog, s);
      if (s.kind === "group")
        meta = `${s.memberIds.length > 1 ? "Group" : STRUCTURE_TYPE_LABELS[s.type]} · ${meta.split(" · ").slice(1).join(" · ") || STRUCTURE_TYPE_LABELS[s.type]}`;
      if (s.laterality === "left" || s.laterality === "right")
        side = s.laterality === "left" ? "Left" : "Right";
      if (s.laterality === "bilateral") side = "Both sides";
      if (s.kind === "reference" && s.parts.length === 0) note = "No 3D model";
    }
  }
  return (
    <button
      type="button"
      role="option"
      aria-selected={active}
      data-active={active}
      className="al-result"
      onClick={onChoose}
    >
      <span className="al-result-name">
        {e.name}
        {hit.via && <span className="al-result-via">matches “{hit.via}”</span>}
      </span>
      <span className="al-result-meta">
        {meta}
        {side && <span className="al-chip">{side}</span>}
        {note && <span className="al-chip muted">{note}</span>}
      </span>
    </button>
  );
}

// ------------------------------------------------------------------------------- regions

function RegionsTab({ catalog, state, actions }: PanelProps) {
  const activeRegion = state.scene?.kind === "region" ? state.scene.regionId : undefined;
  const activeSide = state.scene?.side;
  const [open, setOpen] = useState<Set<string>>(() => new Set());
  // Reveal the active region in the tree whenever a region scene opens.
  useEffect(() => {
    if (!activeRegion) return;
    setOpen((o) => {
      const n = new Set(o);
      n.add(activeRegion);
      let p = catalog.regions.parent.get(activeRegion);
      while (p) {
        n.add(p);
        p = catalog.regions.parent.get(p);
      }
      return n;
    });
  }, [activeRegion, catalog]);
  const toggle = (id: string) =>
    setOpen((o) => {
      const n = new Set(o);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const lateralActive = activeRegion && isLateralRegion(catalog.regions, activeRegion);
  return (
    <div className="al-tree" role="tree" aria-label="Body regions">
      {lateralActive && (
        <div className="al-side-switch" role="group" aria-label="Side">
          <span>Side</span>
          {(["right", "left", "both"] as const).map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={activeSide === s}
              onClick={() => actions.setSide(s)}
            >
              {s === "both" ? "Both" : s === "right" ? "Right" : "Left"}
            </button>
          ))}
        </div>
      )}
      {REGION_TREE.map((node) => (
        <RegionRow
          key={node.id}
          node={node}
          depth={0}
          catalog={catalog}
          open={open}
          toggle={toggle}
          active={activeRegion}
          actions={actions}
        />
      ))}
      <p className="al-tree-note">
        Expand a group to see its parts without loading anything. Choose a name to open it in the
        viewer.
      </p>
    </div>
  );
}

function RegionRow({
  node,
  depth,
  catalog,
  open,
  toggle,
  active,
  actions,
}: {
  node: RegionNode;
  depth: number;
  catalog: Catalog;
  open: Set<string>;
  toggle: (id: string) => void;
  active: string | undefined;
  actions: PanelProps["actions"];
}) {
  const count = catalog.regions.parts.get(node.id)?.length ?? 0;
  const empty = count === 0 && !node.contentId;
  const isOpen = open.has(node.id);
  const hasKids = !!node.children?.length;
  return (
    <div
      role="treeitem"
      aria-expanded={hasKids ? isOpen : undefined}
      aria-selected={active === node.id}
      aria-level={depth + 1}
    >
      <div
        className="al-tree-row"
        data-active={active === node.id}
        style={{ paddingLeft: 4 + depth * 14 }}
      >
        {hasKids ? (
          <button
            type="button"
            className="al-tree-toggle"
            aria-label={`${isOpen ? "Collapse" : "Expand"} ${node.name}`}
            aria-expanded={isOpen}
            onClick={() => toggle(node.id)}
          >
            <ChevronRight size={15} style={{ transform: isOpen ? "rotate(90deg)" : undefined }} />
          </button>
        ) : (
          <span className="al-tree-spacer" />
        )}
        <button
          type="button"
          className="al-tree-name"
          disabled={empty}
          title={empty ? "No 3D structures are available for this region" : `Open ${node.name}`}
          onClick={() => {
            actions.openRegion(node.id);
            if (hasKids && !isOpen) toggle(node.id);
          }}
        >
          <span>{depth === 0 ? node.name : node.name}</span>
          {node.hint && <small>{node.hint}</small>}
          {empty && <small>Not available in 3D</small>}
        </button>
        {active === node.id && <span className="al-active-pill">Open</span>}
      </div>
      {hasKids && isOpen && (
        <div role="group">
          {node.children!.map((c) => (
            <RegionRow
              key={c.id}
              node={c}
              depth={depth + 1}
              catalog={catalog}
              open={open}
              toggle={toggle}
              active={active}
              actions={actions}
            />
          ))}
        </div>
      )}
    </div>
  );
}

// ------------------------------------------------------------------------------- systems

function SystemsTab({ catalog, state, actions }: PanelProps) {
  const [open, setOpen] = useState<SystemId | null>(null);
  const [limit, setLimit] = useState(80);
  const systems = SYSTEMS.filter((s) => (catalog.systemParts.get(s.id)?.length ?? 0) > 0);
  const members = useMemo(() => {
    if (!open) return [];
    return structuresInParts(catalog, catalog.systemParts.get(open) ?? [])
      .map((id) => catalog.structures.get(id)!)
      .filter(Boolean)
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [catalog, open]);
  const activeSystem = state.scene?.kind === "system" ? state.scene.systemId : undefined;
  const activeStructure = state.scene?.kind === "structure" ? state.scene.structureId : undefined;
  return (
    <div className="al-systems">
      <div className="al-section-label">Common organs</div>
      <div className="al-chips">
        {QUICK_ORGANS.filter((o) => getStructure(catalog, o.id)).map((o) => (
          <button
            key={o.id}
            type="button"
            className="al-chip-btn"
            aria-pressed={activeStructure === o.id}
            onClick={() => actions.openStructureScene(o.id)}
          >
            {o.label}
          </button>
        ))}
        {QUICK_REGIONS.map((r) => (
          <button
            key={r.regionId}
            type="button"
            className="al-chip-btn"
            onClick={() => actions.openRegion(r.regionId)}
          >
            {r.label}
          </button>
        ))}
      </div>
      <div className="al-section-label">Systems</div>
      {systems.map((s) => (
        <div key={s.id} className="al-system-block">
          <div className="al-tree-row" data-active={activeSystem === s.id}>
            <button
              type="button"
              className="al-tree-toggle"
              aria-expanded={open === s.id}
              aria-label={`${open === s.id ? "Collapse" : "Expand"} ${s.name}`}
              onClick={() => {
                setOpen(open === s.id ? null : s.id);
                setLimit(80);
              }}
            >
              <ChevronRight
                size={15}
                style={{ transform: open === s.id ? "rotate(90deg)" : undefined }}
              />
            </button>
            <button
              type="button"
              className="al-tree-name"
              onClick={() => actions.openSystem(s.id)}
              title={`Show the whole ${s.name.toLowerCase()}`}
            >
              <span className="al-system-dot" style={{ background: s.color }} aria-hidden />
              <span>{s.name}</span>
            </button>
            {activeSystem === s.id && <span className="al-active-pill">Open</span>}
          </div>
          {open === s.id && (
            <ul className="al-member-list">
              {members.slice(0, limit).map((m) => (
                <li key={m.id}>
                  <button
                    type="button"
                    data-active={state.selectedId === m.id}
                    onClick={() => actions.choose(m.id, { focus: true, pushHistory: true })}
                  >
                    {m.name}
                  </button>
                </li>
              ))}
              {members.length > limit && (
                <li>
                  <button
                    type="button"
                    className="al-link-btn"
                    onClick={() => setLimit((l) => l + 120)}
                  >
                    Show more ({members.length - limit} remaining)
                  </button>
                </li>
              )}
            </ul>
          )}
        </div>
      ))}
    </div>
  );
}
