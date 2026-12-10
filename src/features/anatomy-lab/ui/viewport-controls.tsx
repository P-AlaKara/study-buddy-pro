import { useEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import {
  Box,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Ellipsis,
  Eye,
  EyeOff,
  Focus,
  Layers3,
  LayoutGrid,
  ListTree,
  Loader2,
  Minus,
  Pause,
  Plus,
  RotateCcw,
  RotateCw,
  ScanSearch,
  Tag,
  Undo2,
} from "lucide-react";
import { SYSTEMS, type SystemId } from "../engine/anatomy";
import { VIEW_LABELS, type ViewerHandle, type ViewPreset } from "../engine/viewer-types";
import { getStructure } from "../catalog/catalog";
import { isSelectionVisible, scenePartSet, selectionStructures } from "../state/workspace";
import { LabMenu, LabMenuItem, LabTip } from "./compact-chrome";
import { GROUP_LABELS, type PanelProps } from "./types";

// ------------------------------------------------------------------------- orientation cube

/**
 * A CSS cube that mirrors the live camera. Faces are labelled with the SUBJECT's anatomical
 * directions; the +X face of the model is the subject's left. Updated straight from the viewer's
 * camera subscription (no React state), so orbiting never re-renders the app.
 */
export function OrientationCube({
  viewer,
  ready,
}: {
  viewer: RefObject<ViewerHandle | null>;
  ready: boolean;
}) {
  const cube = useRef<HTMLDivElement>(null);
  const [menu, setMenu] = useState(false);
  useEffect(() => {
    const v = viewer.current;
    if (!v || !ready) return;
    return v.subscribeCamera(([x, y, z, w]) => {
      // Rotation of the inverse camera quaternion (world → view), then flip Y for CSS.
      const qx = -x,
        qy = -y,
        qz = -z,
        qw = w;
      const m = [
        1 - 2 * (qy * qy + qz * qz),
        2 * (qx * qy - qz * qw),
        2 * (qx * qz + qy * qw),
        2 * (qx * qy + qz * qw),
        1 - 2 * (qx * qx + qz * qz),
        2 * (qy * qz - qx * qw),
        2 * (qx * qz - qy * qw),
        2 * (qy * qz + qx * qw),
        1 - 2 * (qx * qx + qy * qy),
      ];
      // A = F·M·F with F = diag(1, −1, 1)
      const a = [m[0]!, -m[1]!, m[2]!, -m[3]!, m[4]!, -m[5]!, m[6]!, -m[7]!, m[8]!];
      if (cube.current)
        cube.current.style.transform = `matrix3d(${a[0]},${a[3]},${a[6]},0,${a[1]},${a[4]},${a[7]},0,${a[2]},${a[5]},${a[8]},0,0,0,0,1)`;
    });
  }, [viewer, ready]);
  const set = (v: ViewPreset) => {
    viewer.current?.setView(v);
    setMenu(false);
  };
  const faces: { cls: string; label: string; short: string; view: ViewPreset }[] = [
    { cls: "front", label: "Anterior", short: "A", view: "anterior" },
    { cls: "back", label: "Posterior", short: "P", view: "posterior" },
    { cls: "left", label: "Left lateral", short: "L", view: "left-lateral" },
    { cls: "right", label: "Right lateral", short: "R", view: "right-lateral" },
    { cls: "top", label: "Superior", short: "S", view: "superior" },
    { cls: "bottom", label: "Inferior", short: "I", view: "inferior" },
  ];
  return (
    <div className="al-orient">
      <div className="al-cube-stage" aria-hidden>
        <div className="al-cube" ref={cube}>
          {faces.map((f) => (
            <button
              key={f.cls}
              type="button"
              tabIndex={-1}
              className={`al-face ${f.cls}`}
              onClick={() => set(f.view)}
              title={`${f.label} view`}
            >
              {f.short}
            </button>
          ))}
        </div>
      </div>
      <button
        type="button"
        className="al-orient-menu-btn"
        aria-expanded={menu}
        aria-haspopup="menu"
        onClick={() => setMenu((m) => !m)}
      >
        Views <ChevronDown size={13} />
      </button>
      {menu && (
        <div className="al-orient-menu" role="menu" aria-label="Anatomical views">
          {(Object.keys(VIEW_LABELS) as ViewPreset[]).map((v) => (
            <button key={v} type="button" role="menuitem" onClick={() => set(v)}>
              {VIEW_LABELS[v]}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ------------------------------------------------------------------------- toolbar

function Btn({
  label,
  onClick,
  disabled,
  pressed,
  children,
}: {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  pressed?: boolean;
  children: ReactNode;
}) {
  // Compact layouts name the icon on press-and-hold; desktop keeps the native title tooltip.
  return (
    <LabTip label={label} side="left">
      <button
        type="button"
        aria-label={label}
        title={label}
        onClick={onClick}
        disabled={disabled}
        aria-pressed={pressed}
      >
        {children}
      </button>
    </LabTip>
  );
}

export function ViewToolbar({
  catalog,
  state,
  actions,
  viewer,
  autoRotate,
  setAutoRotate,
  mobile,
}: PanelProps & {
  viewer: RefObject<ViewerHandle | null>;
  autoRotate: boolean;
  setAutoRotate: (v: boolean) => void;
  mobile: boolean;
}) {
  const { dispatch } = actions;
  const [pad, setPad] = useState(false);
  const sel = state.selectedId ? getStructure(catalog, state.selectedId) : undefined;
  const selHasGeo = !!sel && sel.parts.length > 0;
  const anyHidden =
    state.hiddenGroups.length > 0 || Object.values(state.visibility).some((v) => !v);
  const selVisible = sel ? isSelectionVisible(catalog, state, sel.id) : false;
  // Desktop: the full column. Compact: the everyday tools stay on the rail and the rest sit in a
  // labelled "More tools" menu, so the rail stays short and never covers the model.
  if (mobile)
    return (
      <div
        className="al-toolbar"
        role="toolbar"
        aria-label="Viewport tools"
        aria-orientation="vertical"
        data-compact="true"
      >
        <Btn
          label="Reset camera view"
          onClick={() =>
            state.scene && viewer.current?.frame([...scenePartSet(state)], state.scene.view)
          }
        >
          <RotateCcw size={18} />
        </Btn>
        <Btn label="Focus selected structure" disabled={!selHasGeo} onClick={actions.focusSelected}>
          <ScanSearch size={18} />
        </Btn>
        <Btn
          label={state.isolation ? "Exit isolation" : "Isolate selected structure"}
          disabled={!state.isolation && !selHasGeo}
          pressed={!!state.isolation}
          onClick={() =>
            dispatch(
              state.isolation
                ? { type: "exitIsolation" }
                : { type: "isolateStructure", id: sel!.id },
            )
          }
        >
          <Focus size={18} />
        </Btn>
        <Btn
          label={selVisible ? "Hide selected structure" : "Show selected structure"}
          disabled={!selHasGeo}
          pressed={!!sel && !selVisible}
          onClick={() =>
            sel &&
            dispatch({
              type: "setStructuresHidden",
              ids: selectionStructures(catalog, state, sel.id),
              hidden: selVisible,
            })
          }
        >
          <EyeOff size={18} />
        </Btn>
        <Btn
          label={state.labels ? "Hide labels" : "Show labels"}
          pressed={state.labels}
          onClick={() => dispatch({ type: "setLabels", on: !state.labels })}
        >
          <Tag size={18} />
        </Btn>
        <LabMenu
          label="More viewport tools"
          align="end"
          placement="left"
          renderTrigger={({ open: menuOpen, props }) => (
            <LabTip label="More tools" side="left">
              <button {...props} aria-label="More tools" aria-pressed={menuOpen || pad}>
                <Ellipsis size={18} />
              </button>
            </LabTip>
          )}
        >
          <LabMenuItem
            icon={<Eye size={17} />}
            disabled={!anyHidden}
            hint={anyHidden ? undefined : "Nothing is hidden"}
            onSelect={() => dispatch({ type: "showAll" })}
          >
            Restore hidden structures
          </LabMenuItem>
          <LabMenuItem
            icon={autoRotate ? <Pause size={17} /> : <RotateCw size={17} />}
            disabled={state.mode === "inventory"}
            current={autoRotate}
            onSelect={() => setAutoRotate(!autoRotate)}
          >
            {autoRotate ? "Stop auto-rotate" : "Auto-rotate"}
          </LabMenuItem>
          <LabMenuItem
            icon={<Undo2 size={17} />}
            hint="Visibility, opacity and mode"
            onSelect={() => dispatch({ type: "resetScene" })}
          >
            Reset the scene
          </LabMenuItem>
          <LabMenuItem
            icon={<Box size={17} />}
            current={pad}
            hint="Rotate, tilt and zoom with buttons"
            onSelect={() => setPad((p) => !p)}
          >
            {pad ? "Hide camera buttons" : "Camera buttons"}
          </LabMenuItem>
        </LabMenu>
        {pad && (
          <div className="al-pad" role="group" aria-label="Camera buttons">
            <Btn label="Zoom in" onClick={() => viewer.current?.zoom(0.8)}>
              <Plus size={17} />
            </Btn>
            <Btn label="Zoom out" onClick={() => viewer.current?.zoom(1.25)}>
              <Minus size={17} />
            </Btn>
            <Btn label="Rotate left" onClick={() => viewer.current?.orbit(0.3, 0)}>
              <ChevronLeft size={17} />
            </Btn>
            <Btn label="Rotate right" onClick={() => viewer.current?.orbit(-0.3, 0)}>
              <ChevronRight size={17} />
            </Btn>
            <Btn label="Tilt up" onClick={() => viewer.current?.orbit(0, -0.25)}>
              <ChevronUp size={17} />
            </Btn>
            <Btn label="Tilt down" onClick={() => viewer.current?.orbit(0, 0.25)}>
              <ChevronDown size={17} />
            </Btn>
          </div>
        )}
      </div>
    );
  return (
    <div
      className="al-toolbar"
      role="toolbar"
      aria-label="Viewport tools"
      aria-orientation="vertical"
    >
      <Btn
        label="Reset camera view"
        onClick={() =>
          state.scene && viewer.current?.frame([...scenePartSet(state)], state.scene.view)
        }
      >
        <RotateCcw size={17} />
      </Btn>
      <Btn label="Focus selected structure" disabled={!selHasGeo} onClick={actions.focusSelected}>
        <ScanSearch size={17} />
      </Btn>
      <Btn
        label={state.isolation ? "Exit isolation" : "Isolate selected structure"}
        disabled={!state.isolation && !selHasGeo}
        pressed={!!state.isolation}
        onClick={() =>
          dispatch(
            state.isolation ? { type: "exitIsolation" } : { type: "isolateStructure", id: sel!.id },
          )
        }
      >
        <Focus size={17} />
      </Btn>
      <Btn
        label={selVisible ? "Hide selected structure" : "Show selected structure"}
        disabled={!selHasGeo}
        pressed={!!sel && !selVisible}
        onClick={() =>
          sel &&
          dispatch({
            type: "setStructuresHidden",
            ids: selectionStructures(catalog, state, sel.id),
            hidden: selVisible,
          })
        }
      >
        <EyeOff size={17} />
      </Btn>
      <Btn
        label="Restore hidden structures"
        disabled={!anyHidden}
        onClick={() => dispatch({ type: "showAll" })}
      >
        <Eye size={17} />
      </Btn>
      <Btn
        label={state.labels ? "Hide labels" : "Show labels"}
        pressed={state.labels}
        onClick={() => dispatch({ type: "setLabels", on: !state.labels })}
      >
        <Tag size={17} />
      </Btn>
      <Btn
        label={autoRotate ? "Stop auto-rotate" : "Auto-rotate"}
        pressed={autoRotate}
        disabled={state.mode === "inventory"}
        onClick={() => setAutoRotate(!autoRotate)}
      >
        {autoRotate ? <Pause size={17} /> : <RotateCw size={17} />}
      </Btn>
      <Btn
        label="Reset scene visibility, opacity and mode"
        onClick={() => dispatch({ type: "resetScene" })}
      >
        <Undo2 size={17} />
      </Btn>
      <span className="al-divider" />
      <Btn
        label="Camera buttons (rotate, pan, zoom)"
        pressed={pad}
        onClick={() => setPad((p) => !p)}
      >
        <Box size={17} />
      </Btn>
      {pad && (
        <div className="al-pad" role="group" aria-label="Camera buttons">
          <Btn label="Zoom in" onClick={() => viewer.current?.zoom(0.8)}>
            <Plus size={16} />
          </Btn>
          <Btn label="Zoom out" onClick={() => viewer.current?.zoom(1.25)}>
            <Minus size={16} />
          </Btn>
          <Btn label="Rotate left" onClick={() => viewer.current?.orbit(0.3, 0)}>
            <ChevronLeft size={16} />
          </Btn>
          <Btn label="Rotate right" onClick={() => viewer.current?.orbit(-0.3, 0)}>
            <ChevronRight size={16} />
          </Btn>
          <Btn label="Tilt up" onClick={() => viewer.current?.orbit(0, -0.25)}>
            <ChevronUp size={16} />
          </Btn>
          <Btn label="Tilt down" onClick={() => viewer.current?.orbit(0, 0.25)}>
            <ChevronDown size={16} />
          </Btn>
        </div>
      )}
    </div>
  );
}

// ------------------------------------------------------------------------- mode dock

export function ModeDock({
  catalog,
  state,
  actions,
  spatialReason,
  mobile,
  compact,
  onOpenExplore,
}: PanelProps & {
  spatialReason: string | null;
  mobile: boolean;
  compact: boolean;
  /** Phones and tablets: an Explore button opens the navigation sheet (when there is one). */
  onOpenExplore?: (() => void) | undefined;
}) {
  const { dispatch } = actions;
  const groups = SYSTEMS.filter((s) =>
    [...scenePartSet(state)].some((i) => catalog.parts[i]!.system === s.id),
  );
  const sel = state.selectedId ? getStructure(catalog, state.selectedId) : undefined;
  const modes = [
    { id: "assembled", label: "Assembled", short: "Assembled", icon: <Layers3 size={15} /> },
    { id: "spatial", label: "Spatial explosion", short: "Explosion", icon: <Box size={15} /> },
    {
      id: "inventory",
      label: "Component inventory",
      short: "Inventory",
      icon: <LayoutGrid size={15} />,
    },
  ] as const;
  return (
    <div className="al-dock" data-compact={compact && !mobile}>
      {mobile && onOpenExplore && (
        <button
          type="button"
          className="al-dock-explore"
          onClick={onOpenExplore}
          aria-label="Explore: browse regions, systems and search"
        >
          <ListTree size={18} />
          <span>Explore</span>
        </button>
      )}
      <div className="al-dock-main">
        <div className="al-seg" role="radiogroup" aria-label="Exploration mode">
          {modes.map((m) => (
            <LabTip key={m.id} label={m.label} side="top">
              <button
                type="button"
                role="radio"
                aria-checked={state.mode === m.id}
                onClick={() => dispatch({ type: "setMode", mode: m.id })}
                title={m.label}
                aria-label={m.label}
              >
                {m.icon}
                <span className="al-seg-label">{mobile ? m.short : m.label}</span>
              </button>
            </LabTip>
          ))}
        </div>
        {state.mode === "spatial" &&
          (spatialReason ? (
            <p className="al-dock-note" role="status">
              {spatialReason}
            </p>
          ) : (
            <div className="al-explode">
              <label htmlFor="al-explode">Separation</label>
              <input
                id="al-explode"
                type="range"
                min={0}
                max={100}
                step={1}
                value={Math.round(state.explode * 100)}
                aria-valuetext={`${Math.round(state.explode * 100)} percent`}
                onChange={(e) =>
                  dispatch({ type: "setExplode", value: Number(e.target.value) / 100 })
                }
              />
              <output>{Math.round(state.explode * 100)}%</output>
              <button
                type="button"
                className="al-link-btn"
                onClick={() => dispatch({ type: "setExplode", value: 0 })}
              >
                Reset
              </button>
            </div>
          ))}
        {state.mode === "spatial" && !spatialReason && (
          <p className="al-dock-hint">
            Visual aid only — structures keep their arrangement but are not a dissection.
          </p>
        )}
        {state.mode === "inventory" && (
          <div className="al-inventory-tools">
            <input
              type="search"
              value={state.inventory.query}
              placeholder="Find a component…"
              aria-label="Search the component inventory"
              onChange={(e) => dispatch({ type: "setInventoryFilter", query: e.target.value })}
            />
            <select
              value={state.inventory.group}
              aria-label="Filter components by type"
              onChange={(e) =>
                dispatch({ type: "setInventoryFilter", group: e.target.value as SystemId | "all" })
              }
            >
              <option value="all">All types</option>
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {GROUP_LABELS[g.id]}
                </option>
              ))}
            </select>
            {sel && sel.parts.length > 0 && (
              <button type="button" className="al-action" onClick={() => actions.showInContext()}>
                Show in anatomical context
              </button>
            )}
          </div>
        )}
        {state.mode === "inventory" && (
          <p className="al-dock-hint">
            Components are grouped by type and shown at true relative size; zoom in to inspect small
            ones.
          </p>
        )}
        {state.mode === "assembled" && !mobile && (
          <p className="al-dock-hint">
            Drag to orbit · scroll or pinch to zoom · tap a structure to select it
          </p>
        )}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------------- status

export function SceneStatus({
  loading,
  failed,
  label,
  onRetry,
  onCancel,
}: {
  loading: boolean;
  failed: boolean;
  label: string;
  onRetry: () => void;
  onCancel: () => void;
}) {
  if (failed)
    return (
      <div className="al-status error" role="alert">
        <span>Some anatomy for {label} could not be downloaded.</span>
        <button type="button" className="al-action" onClick={onRetry}>
          <RotateCcw size={14} /> Retry
        </button>
      </div>
    );
  if (!loading) return null;
  return (
    <div className="al-status" role="status">
      <Loader2 size={16} className="al-spin" />
      <span>Loading {label}…</span>
      <button type="button" className="al-link-btn" onClick={onCancel}>
        Cancel
      </button>
    </div>
  );
}
