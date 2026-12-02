import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import * as T from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { createExplosionLayout } from "./explosion-layout";
import { decodeModelResponse } from "./model-download";
import { PointerTap } from "./pointer-tap";
import { computeSpatialOffsets } from "./spatial-explode";
import { SYSTEMS, type Atlas, type Part } from "./anatomy";
import {
  VIEW_DIRECTIONS,
  type CameraSnapshot,
  type ExploreMode,
  type LabelSpec,
  type LoadStatus,
  type PartRender,
  type ViewerHandle,
  type ViewInsets,
  type ViewPreset,
} from "./viewer-types";

/**
 * The anatomy renderer. Adapted from the Human Atlas engine (MIT): geometry is streamed in gzip
 * chunks, merged into per-system batches, and per-part translation / opacity / highlight are
 * driven through small GPU data textures so thousands of meshes cost a few draw calls.
 *
 * Medley changes (see MODIFICATIONS.md): chunks load on demand for the parts a scene needs;
 * per-part opacity with an opaque and a translucent pass; two highlight tones; spatial explosion
 * and component inventory as separate modes; explicit camera commands (focus keeps orientation,
 * presets keep distance) with short tweens; engine-managed labels; keyboard camera control.
 */

export interface ViewerProps {
  parts: Part[];
  chunks: Atlas["chunks"];
  /** Part indices whose geometry must be available. Chunks load on demand and stay cached. */
  required: number[];
  render: PartRender;
  mode: ExploreMode;
  explode: number;
  /** Explosion group per part (−1 = not exploded); null when spatial view is unsupported. */
  spatialGroups: Int32Array | null;
  /** Parts arranged in the component inventory. */
  inventory: number[];
  inventoryRank: (p: Part) => number;
  labels: LabelSpec[];
  hoverLabels: boolean;
  autoRotate: boolean;
  insets: ViewInsets;
  reducedMotion: boolean;
  nameOf: (index: number) => string;
  onPick: (index: number | null) => void;
  onLoad: (status: LoadStatus) => void;
  onError: (kind: "webgl" | "context", message: string) => void;
}

const OPAQUE = 0.995;
const PICKABLE = 0.05;
const BODY_CENTRE_Y = 0.85;

type ChunkState = "idle" | "loading" | "loaded" | "error";

const AnatomyViewer = forwardRef<ViewerHandle, ViewerProps>(function AnatomyViewer(props, ref) {
  const host = useRef<HTMLDivElement>(null);
  const latest = useRef(props);
  latest.current = props;
  const api = useRef<ViewerHandle | null>(null);

  useImperativeHandle(
    ref,
    () => ({
      focus: (p, o) => api.current?.focus(p, o),
      frame: (p, v, o) => api.current?.frame(p, v, o),
      setView: (v) => api.current?.setView(v),
      orbit: (a, b) => api.current?.orbit(a, b),
      zoom: (f) => api.current?.zoom(f),
      pan: (x, y) => api.current?.pan(x, y),
      getCamera: () => api.current?.getCamera() ?? { position: [0, 0, 0], target: [0, 0, 0] },
      setCamera: (s) => api.current?.setCamera(s),
      subscribeCamera: (l) => api.current?.subscribeCamera(l) ?? (() => {}),
      retry: () => api.current?.retry(),
    }),
    [],
  );

  const { parts, chunks } = props;
  useEffect(() => {
    const el = host.current!;
    let disposed = false,
      frame = 0,
      dirty = true;
    const abort = new AbortController();
    let renderer: T.WebGLRenderer;
    try {
      renderer = new T.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: "high-performance",
      });
    } catch {
      latest.current.onError(
        "webgl",
        "This browser could not start the 3D viewer. WebGL may be disabled or unsupported on this device.",
      );
      return;
    }
    const lowPower = () => el.clientWidth < 768 || el.clientHeight < 600;
    renderer.setPixelRatio(Math.min(devicePixelRatio, lowPower() ? 1.5 : 2));
    renderer.setClearColor("#34373d");
    renderer.outputColorSpace = T.SRGBColorSpace;
    renderer.toneMapping = T.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    el.appendChild(renderer.domElement);
    const canvas = renderer.domElement;
    canvas.tabIndex = 0;
    canvas.setAttribute("role", "application");
    canvas.setAttribute(
      "aria-label",
      "Interactive 3D anatomy. Drag to orbit, pinch or scroll to zoom, tap a structure to select it. With the keyboard: arrow keys orbit, Shift and arrow keys pan, plus and minus zoom.",
    );

    const scene = new T.Scene(),
      camera = new T.PerspectiveCamera(34, 1, 0.005, 100),
      controls = new OrbitControls(camera, canvas);
    controls.target.set(0, BODY_CENTRE_Y, 0);
    camera.position.set(0, BODY_CENTRE_Y + 0.08, 4);
    controls.enableDamping = true;
    controls.dampingFactor = 0.085;
    controls.minDistance = 0.05;
    controls.maxDistance = 40;
    controls.minPolarAngle = 0;
    controls.maxPolarAngle = Math.PI;
    controls.addEventListener("change", () => {
      dirty = true;
    });
    controls.addEventListener("start", () => {
      tween = null;
    });

    const pmrem = new T.PMREMGenerator(renderer),
      room = new RoomEnvironment(),
      env = pmrem.fromScene(room, 0.04);
    scene.environment = env.texture;
    room.dispose();
    pmrem.dispose();
    // Soft neutral gradient backdrop (upstream look): keeps dark-red vessels and pale bone legible.
    const bgCanvas = document.createElement("canvas");
    bgCanvas.width = bgCanvas.height = 64;
    const bgCtx = bgCanvas.getContext("2d")!;
    const bgGrad = bgCtx.createRadialGradient(32, 26, 4, 32, 34, 48);
    bgGrad.addColorStop(0, "#64686f");
    bgGrad.addColorStop(1, "#303338");
    bgCtx.fillStyle = bgGrad;
    bgCtx.fillRect(0, 0, 64, 64);
    const bgTexture = new T.CanvasTexture(bgCanvas);
    bgTexture.colorSpace = T.SRGBColorSpace;
    scene.background = bgTexture;
    scene.add(new T.HemisphereLight(0xeef1f6, 0x5b5f66, 0.72));
    const key = new T.DirectionalLight(0xfff6ec, 2.15);
    key.position.set(-2, 4, 3);
    const rim = new T.DirectionalLight(0xdfe8ff, 1.5);
    rim.position.set(2, 2, -3);
    const fill = new T.DirectionalLight(0xf3f0ff, 0.6);
    fill.position.set(0, 1.2, 4);
    // Lights follow the camera so every orientation (including inferior) stays readable.
    const lightRig = new T.Group();
    lightRig.add(key, rim, fill);
    scene.add(camera);
    camera.add(lightRig);
    lightRig.position.set(0, 0, 0);

    const n = parts.length;
    const width = T.MathUtils.ceilPowerOfTwo(n),
      data = new Float32Array(width * 4),
      partTexture = new T.DataTexture(data, width, 1, T.RGBAFormat, T.FloatType);
    partTexture.needsUpdate = true;
    const selData = new Uint8Array(width * 4),
      selTexture = new T.DataTexture(selData, width, 1);
    selTexture.needsUpdate = true;

    const centers = new Float32Array(n * 3);
    const boxes = parts.map((p, i) => {
      centers[i * 3] = (p.bounds[0][0] + p.bounds[1][0]) / 2;
      centers[i * 3 + 1] = (p.bounds[0][1] + p.bounds[1][1]) / 2;
      centers[i * 3 + 2] = (p.bounds[0][2] + p.bounds[1][2]) / 2;
      return new T.Box3(
        new T.Vector3().fromArray(p.bounds[0]),
        new T.Vector3().fromArray(p.bounds[1]),
      );
    });
    const spatialBase = new Float32Array(n * 3);
    const invBase = new Float32Array(n * 3);
    const partLoaded = new Uint8Array(n);
    let packW = 1,
      packH = 1;

    // Inventory markers: small dots so tiny components stay findable in the grid.
    const markerPositions = new Float32Array(n * 3).fill(10000),
      markerGeometry = new T.BufferGeometry();
    markerGeometry.setAttribute("position", new T.BufferAttribute(markerPositions, 3));
    const markerMaterial = new T.PointsMaterial({
      color: 0x64748b,
      size: 5,
      sizeAttenuation: false,
      transparent: true,
      opacity: 0.72,
      depthTest: false,
    });
    markerMaterial.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        "#include <clipping_planes_fragment>",
        "#include <clipping_planes_fragment>\nif (distance(gl_PointCoord, vec2(0.5)) > 0.5) discard;",
      );
    };
    const markers = new T.Points(markerGeometry, markerMaterial);
    markers.frustumCulled = false;
    markers.renderOrder = 10;
    markers.visible = false;
    scene.add(markers);

    const hover = document.createElement("div");
    hover.className = "part-hover";
    hover.setAttribute("role", "tooltip");
    hover.hidden = true;
    el.appendChild(hover);
    const labelLayer = document.createElement("div");
    labelLayer.className = "al-label-layer";
    labelLayer.setAttribute("aria-hidden", "true");
    el.appendChild(labelLayer);
    const labelEls = new Map<string, HTMLDivElement>();

    // ---------------------------------------------------------------- materials
    const materials: T.Material[] = [];
    const materialFor = (system: string, translucent: boolean) => {
      const m = new T.MeshStandardMaterial({
        color: SYSTEMS.find((s) => s.id === system)?.color ?? "#aebbb8",
        metalness: 0.0,
        roughness: 0.62,
        envMapIntensity: 0.55,
        side: T.DoubleSide,
        transparent: translucent,
        depthWrite: !translucent,
      });
      m.onBeforeCompile = (shader) => {
        shader.uniforms["partState"] = { value: partTexture };
        shader.uniforms["selectionState"] = { value: selTexture };
        shader.uniforms["stateWidth"] = { value: width };
        shader.vertexShader =
          "attribute float partIndex; uniform sampler2D partState; uniform sampler2D selectionState; uniform float stateWidth; varying float partOpacity; varying float partSelected; varying float partRelated; varying float partShade;\n" +
          shader.vertexShader;
        shader.vertexShader = shader.vertexShader.replace(
          "#include <begin_vertex>",
          "#include <begin_vertex>\nvec2 stateUv = vec2((partIndex + 0.5) / stateWidth, 0.5); vec4 state = texture2D(partState, stateUv); transformed += state.xyz; partOpacity = state.w; vec4 sel = texture2D(selectionState, stateUv); partSelected = sel.r; partRelated = sel.g; partShade = fract(sin(partIndex * 12.9898) * 43758.5453);",
        );
        // Cull in the vertex stage: parts that this pass does not draw collapse to a single point
        // outside the clip volume, so hidden geometry sharing a batch is never rasterised.
        shader.vertexShader = shader.vertexShader.replace(
          "#include <project_vertex>",
          translucent
            ? `#include <project_vertex>\nif (partOpacity >= ${OPAQUE} || partOpacity < 0.003) gl_Position = vec4(0.0, 0.0, 2.0, 1.0);`
            : `#include <project_vertex>\nif (partOpacity < ${OPAQUE}) gl_Position = vec4(0.0, 0.0, 2.0, 1.0);`,
        );
        shader.fragmentShader =
          "varying float partOpacity; varying float partSelected; varying float partRelated; varying float partShade;\n" +
          shader.fragmentShader;
        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <clipping_planes_fragment>",
          translucent
            ? `#include <clipping_planes_fragment>\nif (partOpacity >= ${OPAQUE} || partOpacity < 0.003) discard;`
            : `#include <clipping_planes_fragment>\nif (partOpacity < ${OPAQUE}) discard;`,
        );
        // Anatomical colour is never repainted; a small per-part lightness shift separates
        // neighbouring pieces of the same system.
        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <color_fragment>",
          "#include <color_fragment>\ndiffuseColor.rgb *= mix(0.84, 1.08, partShade);",
        );
        // Selection = light-blue rim; related structure = warm amber rim. Surfaces keep their colour.
        shader.fragmentShader = shader.fragmentShader.replace(
          "#include <emissivemap_fragment>",
          "#include <emissivemap_fragment>\nfloat selRim = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 2.2);\ntotalEmissiveRadiance += vec3(0.32, 0.64, 1.0) * selRim * partSelected * 1.15 + vec3(1.0, 0.66, 0.25) * selRim * partRelated * 1.05;",
        );
        if (translucent)
          shader.fragmentShader = shader.fragmentShader.replace(
            "#include <opaque_fragment>",
            "#include <opaque_fragment>\ngl_FragColor.a *= partOpacity;",
          );
      };
      materials.push(m);
      return m;
    };
    const opaqueMats = new Map(SYSTEMS.map((s) => [s.id as string, materialFor(s.id, false)]));
    const clearMats = new Map(SYSTEMS.map((s) => [s.id as string, materialFor(s.id, true)]));

    // ---------------------------------------------------------------- chunk loading
    const geometries: T.BufferGeometry[] = [];
    const pickers: (T.Mesh | undefined)[] = [];
    type Batch = { opaque: T.Mesh; clear: T.Mesh; parts: number[] };
    const batches: Batch[] = [];
    const chunkState: ChunkState[] = chunks.map(() => "idle");
    let needed = new Set<number>();
    let active = 0;
    const queue: number[] = [];

    const reportLoad = () => {
      let pending = 0,
        failed = false;
      needed.forEach((c) => {
        if (chunkState[c] !== "loaded") pending++;
        if (chunkState[c] === "error") failed = true;
      });
      latest.current.onLoad({ pending, required: needed.size, failed });
    };

    const loadChunk = async (ci: number) => {
      const chunk = chunks[ci]!,
        compressed = !!chunk.gzip && typeof DecompressionStream !== "undefined";
      const response = await fetch(compressed ? chunk.gzip! : chunk.url, { signal: abort.signal });
      const buffer = await decodeModelResponse(response, chunk.bytes, compressed);
      if (disposed) return;
      const groups = new Map<string, { geos: T.BufferGeometry[]; parts: number[] }>();
      parts.forEach((p, i) => {
        if (p.chunk !== ci) return;
        const g = new T.BufferGeometry();
        g.setAttribute(
          "position",
          new T.BufferAttribute(new Float32Array(buffer, p.positions, p.vertexCount * 3), 3),
        );
        g.setAttribute(
          "normal",
          new T.BufferAttribute(new Int16Array(buffer, p.normals, p.vertexCount * 3), 3, true),
        );
        g.setIndex(new T.BufferAttribute(new Uint32Array(buffer, p.indices, p.indexCount), 1));
        g.boundingBox = boxes[i]!.clone();
        g.computeBoundingSphere();
        const pick = new T.Mesh(g);
        pick.matrixAutoUpdate = false;
        pick.position.set(data[i * 4]!, data[i * 4 + 1]!, data[i * 4 + 2]!);
        pick.updateMatrix();
        pick.updateMatrixWorld(true);
        pickers[i] = pick;
        geometries.push(g);
        g.setAttribute(
          "partIndex",
          new T.BufferAttribute(new Float32Array(p.vertexCount).fill(i), 1),
        );
        const entry = groups.get(p.system) ?? { geos: [], parts: [] };
        entry.geos.push(g);
        entry.parts.push(i);
        groups.set(p.system, entry);
        partLoaded[i] = 1;
      });
      groups.forEach(({ geos, parts: list }, system) => {
        const geometry = mergeGeometries(geos, false);
        if (!geometry) throw new Error("Could not assemble anatomy geometry.");
        geometries.push(geometry);
        const opaque = new T.Mesh(geometry, opaqueMats.get(system));
        const clear = new T.Mesh(geometry, clearMats.get(system));
        opaque.frustumCulled = clear.frustumCulled = false;
        clear.renderOrder = 1;
        scene.add(opaque, clear);
        const batch = { opaque, clear, parts: list };
        updateBatch(batch);
        batches.push(batch);
      });
      labelsDirty = true;
      dirty = true;
    };

    const pump = () => {
      while (active < 3 && queue.length) {
        const ci = queue.shift()!;
        if (chunkState[ci] !== "idle") continue;
        chunkState[ci] = "loading";
        active++;
        loadChunk(ci)
          .then(() => {
            if (!disposed) chunkState[ci] = "loaded";
          })
          .catch((e: unknown) => {
            if (disposed || (e instanceof Error && e.name === "AbortError")) return;
            chunkState[ci] = "error";
          })
          .finally(() => {
            active--;
            if (disposed) return;
            reportLoad();
            pump();
          });
      }
    };
    const requestParts = (list: number[]) => {
      needed = new Set(list.map((i) => parts[i]!.chunk));
      // Nearest-first is not knowable without geometry; load in manifest order.
      [...needed]
        .sort((a, b) => a - b)
        .forEach((c) => {
          if (chunkState[c] === "idle" && !queue.includes(c)) queue.push(c);
        });
      reportLoad();
      pump();
    };

    // ---------------------------------------------------------------- camera
    const tmpBox = new T.Box3(),
      tmpV = new T.Vector3(),
      tmpV2 = new T.Vector3();
    let insets: ViewInsets = latest.current.insets;
    let tween: {
      p0: T.Vector3;
      p1: T.Vector3;
      t0: T.Vector3;
      t1: T.Vector3;
      start: number;
      dur: number;
    } | null = null;
    const listeners = new Set<(q: [number, number, number, number]) => void>();

    const applyInsets = () => {
      const w = el.clientWidth,
        h = el.clientHeight;
      if (!w || !h) return;
      camera.setViewOffset(
        w,
        h,
        (insets.right - insets.left) / 2,
        (insets.bottom - insets.top) / 2,
        w,
        h,
      );
      dirty = true;
    };
    const tweenTo = (pos: T.Vector3, target: T.Vector3, dur = 480) => {
      if (latest.current.reducedMotion || dur <= 0) {
        tween = null;
        camera.position.copy(pos);
        controls.target.copy(target);
        controls.update();
        dirty = true;
        return;
      }
      tween = {
        p0: camera.position.clone(),
        p1: pos.clone(),
        t0: controls.target.clone(),
        t1: target.clone(),
        start: performance.now(),
        dur,
      };
    };
    const offsetBox = (i: number, out: T.Box3) =>
      out.copy(boxes[i]!).translate(tmpV.set(data[i * 4]!, data[i * 4 + 1]!, data[i * 4 + 2]!));
    const boxOf = (list: number[], visibleOnly: boolean) => {
      const box = new T.Box3();
      for (const i of list)
        if (!visibleOnly || data[i * 4 + 3]! > 0) box.union(offsetBox(i, tmpBox));
      if (box.isEmpty() && visibleOnly) return boxOf(list, false);
      return box;
    };
    /**
     * Box of parts at their DESTINATION for the requested mode (not mid-animation), so a camera
     * command issued together with a mode change frames where the structure is going.
     */
    const targetBoxOf = (list: number[], includeHidden = false) => {
      const p = latest.current;
      const s = p.mode === "spatial" && p.spatialGroups ? p.explode : 0;
      const inv = p.mode === "inventory" ? 1 : 0;
      const box = new T.Box3();
      const add = (visibleOnly: boolean) => {
        for (const i of list) {
          if (visibleOnly && !(p.render.opacity[i]! > 0)) continue;
          tmpV.set(
            spatialBase[i * 3]! * s * (1 - inv) + invBase[i * 3]! * inv,
            spatialBase[i * 3 + 1]! * s * (1 - inv) + invBase[i * 3 + 1]! * inv,
            spatialBase[i * 3 + 2]! * s * (1 - inv) + invBase[i * 3 + 2]! * inv,
          );
          box.union(tmpBox.copy(boxes[i]!).translate(tmpV));
        }
      };
      if (!includeHidden) add(true);
      if (box.isEmpty()) add(false);
      return box;
    };
    /** Distance that fits `box` in the unobstructed part of the viewport when seen along `dir`. */
    const fitDistance = (box: T.Box3, dir: T.Vector3) => {
      const zAxis = dir.clone().normalize();
      const up = Math.abs(zAxis.y) > 0.98 ? new T.Vector3(0, 0, -1) : new T.Vector3(0, 1, 0);
      const xAxis = new T.Vector3().crossVectors(up, zAxis).normalize();
      const yAxis = new T.Vector3().crossVectors(zAxis, xAxis);
      const c = box.getCenter(new T.Vector3());
      let hw = 0,
        hh = 0,
        hd = 0;
      for (let k = 0; k < 8; k++) {
        tmpV2
          .set(
            k & 1 ? box.max.x : box.min.x,
            k & 2 ? box.max.y : box.min.y,
            k & 4 ? box.max.z : box.min.z,
          )
          .sub(c);
        hw = Math.max(hw, Math.abs(tmpV2.dot(xAxis)));
        hh = Math.max(hh, Math.abs(tmpV2.dot(yAxis)));
        hd = Math.max(hd, Math.abs(tmpV2.dot(zAxis)));
      }
      const w = Math.max(1, el.clientWidth),
        h = Math.max(1, el.clientHeight);
      const availW = Math.max(140, w - insets.left - insets.right),
        availH = Math.max(140, h - insets.top - insets.bottom);
      const tanV = Math.tan(T.MathUtils.degToRad(camera.fov / 2));
      const tanVa = tanV * (availH / h),
        tanHa = tanV * (w / h) * (availW / w);
      return T.MathUtils.clamp(Math.max(hh / tanVa, hw / tanHa) * 1.12 + hd, 0.08, 30);
    };
    const frameBox = (box: T.Box3, dir: T.Vector3, dur?: number) => {
      if (box.isEmpty()) return;
      const c = box.getCenter(new T.Vector3());
      const d = fitDistance(box, dir);
      controls.maxDistance = Math.max(40, d * 2);
      tweenTo(c.clone().addScaledVector(dir.clone().normalize(), d), c, dur);
    };
    const currentDir = () => camera.position.clone().sub(controls.target).normalize();
    const presetDir = (v: ViewPreset) => new T.Vector3(...VIEW_DIRECTIONS[v]).normalize();

    // ---------------------------------------------------------------- picking
    const raycaster = new T.Raycaster(),
      pointer = new T.Vector2(),
      tap = new PointerTap(),
      worldBox = new T.Box3(),
      hitPoint = new T.Vector3();
    type Target = {
      index: number;
      x: number;
      y: number;
      left: number;
      right: number;
      top: number;
      bottom: number;
    };
    let targets: Target[] = [];
    const projected = new T.Vector3();
    const findTarget = (x: number, y: number, radius: number) => {
      let best = -1,
        score = Infinity;
      for (const t of targets) {
        const dx = Math.max(t.left - x, 0, x - t.right),
          dy = Math.max(t.top - y, 0, y - t.bottom),
          distance = Math.hypot(dx, dy);
        if (distance > radius) continue;
        const candidate = distance + Math.hypot(t.x - x, t.y - y) * 0.025;
        if (candidate < score) {
          score = candidate;
          best = t.index;
        }
      }
      return best;
    };
    /** Nearest opaque hit wins; translucent structures are picked only when nothing opaque is hit. */
    const pickAt = (clientX: number, clientY: number, touch: boolean) => {
      const rect = canvas.getBoundingClientRect();
      pointer.set(
        ((clientX - rect.left) / rect.width) * 2 - 1,
        (-(clientY - rect.top) / rect.height) * 2 + 1,
      );
      raycaster.setFromCamera(pointer, camera);
      let nearOpaque = Infinity,
        opaqueHit = -1,
        nearClear = Infinity,
        clearHit = -1;
      pickers.forEach((mesh, i) => {
        const o = data[i * 4 + 3]!;
        if (!mesh || o < PICKABLE) return;
        worldBox.copy(boxes[i]!).translate(mesh.position);
        if (!raycaster.ray.intersectBox(worldBox, hitPoint)) return;
        const hit = raycaster.intersectObject(mesh, false)[0];
        if (!hit) return;
        if (o >= OPAQUE) {
          if (hit.distance < nearOpaque) {
            nearOpaque = hit.distance;
            opaqueHit = i;
          }
        } else if (hit.distance < nearClear) {
          nearClear = hit.distance;
          clearHit = i;
        }
      });
      let found = opaqueHit >= 0 ? opaqueHit : clearHit;
      if (found < 0 && iT > 0.45)
        found = findTarget(clientX - rect.left, clientY - rect.top, touch ? 24 : 16);
      return found;
    };
    let hoverQueued: { x: number; y: number } | null = null;
    const down = (e: PointerEvent) => {
      hover.hidden = true;
      tap.down(e.pointerId, e.clientX, e.clientY, e.pointerType === "touch" ? 12 : 5);
    };
    const move = (e: PointerEvent) => {
      tap.move(e.pointerId, e.clientX, e.clientY);
      if (e.buttons || e.pointerType === "touch" || !latest.current.hoverLabels) {
        hover.hidden = true;
        hoverQueued = null;
        return;
      }
      hoverQueued = { x: e.clientX, y: e.clientY };
    };
    const leave = () => {
      hover.hidden = true;
      hoverQueued = null;
    };
    const cancel = (e: PointerEvent) => tap.cancel(e.pointerId);
    const up = (e: PointerEvent) => {
      if (!tap.up(e.pointerId, e.clientX, e.clientY)) return;
      const found = pickAt(e.clientX, e.clientY, e.pointerType === "touch");
      hover.hidden = true;
      latest.current.onPick(found >= 0 ? found : null);
    };
    const keydown = (e: KeyboardEvent) => {
      const step = 0.16;
      const handled = (() => {
        if (e.key === "+" || e.key === "=") return (handle.zoom(0.82), true);
        if (e.key === "-" || e.key === "_") return (handle.zoom(1.22), true);
        if (!e.key.startsWith("Arrow")) return false;
        const dx = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0;
        const dy = e.key === "ArrowUp" ? -1 : e.key === "ArrowDown" ? 1 : 0;
        if (e.shiftKey) handle.pan(dx * 0.08, -dy * 0.08);
        else handle.orbit(-dx * step, dy * step);
        return true;
      })();
      if (handled) e.preventDefault();
    };
    canvas.addEventListener("pointerdown", down);
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerleave", leave);
    canvas.addEventListener("pointerup", up);
    canvas.addEventListener("pointercancel", cancel);
    canvas.addEventListener("keydown", keydown);

    // ---------------------------------------------------------------- state application
    let lastRender: PartRender | null = null,
      lastGroups: Int32Array | null = null,
      lastInventoryKey = "",
      lastRequired: number[] | null = null,
      lastLabels: LabelSpec[] | null = null,
      invAspect = 0,
      sT = 0,
      iT = 0,
      lastSTarget = 0,
      fitAt = 0,
      labelsDirty = true,
      wasInventory = false;
    let preInventory: CameraSnapshot | null = null;

    function updateBatch(b: Batch) {
      let opaque = false,
        clear = false;
      for (const i of b.parts) {
        const o = data[i * 4 + 3]!;
        if (o >= OPAQUE) opaque = true;
        else if (o > 0.003) clear = true;
        if (opaque && clear) break;
      }
      b.opaque.visible = opaque;
      b.clear.visible = clear;
    }

    const visibleIndices = (r: PartRender) => {
      const out: number[] = [];
      for (let i = 0; i < n; i++) if (r.opacity[i]! > 0) out.push(i);
      return out;
    };

    const writeState = (r: PartRender) => {
      for (let i = 0; i < n; i++) {
        let dx = 0,
          dy = 0,
          dz = 0;
        const s = sT * (1 - iT);
        if (s > 0) {
          dx = spatialBase[i * 3]! * s;
          dy = spatialBase[i * 3 + 1]! * s;
          dz = spatialBase[i * 3 + 2]! * s;
        }
        if (iT > 0) {
          dx += invBase[i * 3]! * iT;
          dy += invBase[i * 3 + 1]! * iT;
          dz += invBase[i * 3 + 2]! * iT;
        }
        const o = r.opacity[i]!;
        data[i * 4] = dx;
        data[i * 4 + 1] = dy;
        data[i * 4 + 2] = dz;
        data[i * 4 + 3] = o;
        selData[i * 4] = r.highlight[i] === 1 ? 255 : 0;
        selData[i * 4 + 1] = r.highlight[i] === 2 ? 255 : 0;
        const mesh = pickers[i];
        if (mesh) {
          mesh.position.set(dx, dy, dz);
          mesh.updateMatrix();
          mesh.updateMatrixWorld(true);
        }
        if (o > 0 && iT > 0.75)
          markerPositions.set(
            [centers[i * 3]! + dx, centers[i * 3 + 1]! + dy, centers[i * 3 + 2]! + dz],
            i * 3,
          );
        else markerPositions.set([10000, 10000, 10000], i * 3);
      }
      partTexture.needsUpdate = true;
      selTexture.needsUpdate = true;
      markerGeometry.attributes["position"]!.needsUpdate = true;
      for (const b of batches) updateBatch(b);
      labelsDirty = true;
      dirty = true;
    };

    const layoutInventory = (list: number[]) => {
      invBase.fill(0);
      const layout = createExplosionLayout(
        list.map((i) => parts[i]!),
        camera.aspect,
        latest.current.inventoryRank,
      );
      packW = layout.width;
      packH = layout.height;
      for (const i of list) {
        const cell = layout.cells.get(parts[i]!.id);
        if (!cell) continue;
        invBase[i * 3] = cell.x - centers[i * 3]!;
        invBase[i * 3 + 1] = cell.y + BODY_CENTRE_Y - centers[i * 3 + 1]!;
        invBase[i * 3 + 2] = -centers[i * 3 + 2]!;
      }
    };
    const frameInventory = () => {
      const box = new T.Box3(
        new T.Vector3(-packW / 2, BODY_CENTRE_Y - packH / 2, -0.05),
        new T.Vector3(packW / 2, BODY_CENTRE_Y + packH / 2, 0.05),
      );
      frameBox(box, presetDir("anterior"));
    };

    const updateLabels = () => {
      const specs = latest.current.labels;
      const seen = new Set<string>();
      const w = el.clientWidth,
        h = el.clientHeight;
      for (const spec of specs) {
        seen.add(spec.key);
        let elx = labelEls.get(spec.key);
        if (!elx) {
          elx = document.createElement("div");
          elx.className = "al-label";
          labelLayer.appendChild(elx);
          labelEls.set(spec.key, elx);
        }
        elx.dataset["tone"] = spec.tone;
        if (elx.textContent !== spec.text) elx.textContent = spec.text;
        if (spec.ariaLabel) elx.setAttribute("aria-label", spec.ariaLabel);
        else elx.removeAttribute("aria-label");
        const box = new T.Box3();
        for (const i of spec.parts)
          if (data[i * 4 + 3]! > 0 && partLoaded[i]) box.union(offsetBox(i, tmpBox));
        if (box.isEmpty()) {
          elx.hidden = true;
          continue;
        }
        if (spec.at) {
          // A verified anchor point, moved with the structure's current offset.
          const first = spec.parts.find((i) => data[i * 4 + 3]! > 0 && partLoaded[i]) ?? 0;
          projected.set(
            spec.at[0] + data[first * 4]!,
            spec.at[1] + data[first * 4 + 1]!,
            spec.at[2] + data[first * 4 + 2]!,
          );
        } else {
          box.getCenter(projected);
          // Anchor at the top of the structure's box so the label sits above it.
          projected.y = box.max.y - (box.max.y - box.min.y) * 0.15;
        }
        projected.project(camera);
        if (projected.z < -1 || projected.z > 1) {
          elx.hidden = true;
          continue;
        }
        elx.hidden = false;
        const x = ((projected.x + 1) * w) / 2,
          y = ((1 - projected.y) * h) / 2;
        elx.style.transform = `translate(${Math.round(Math.max(8, Math.min(w - 8, x)))}px, ${Math.round(Math.max(8, Math.min(h - 8, y)))}px)`;
      }
      labelEls.forEach((elx, k) => {
        if (!seen.has(k)) {
          elx.remove();
          labelEls.delete(k);
        }
      });
    };

    const resize = () => {
      lastInventoryKey = "";
      renderer.setPixelRatio(Math.min(devicePixelRatio, lowPower() ? 1.5 : 2));
      camera.aspect = el.clientWidth / Math.max(1, el.clientHeight);
      camera.updateProjectionMatrix();
      renderer.setSize(el.clientWidth, el.clientHeight);
      applyInsets();
      dirty = true;
    };
    const observer = new ResizeObserver(resize);
    observer.observe(el);

    const clock = new T.Clock();
    const animate = () => {
      if (disposed) return;
      frame = requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05),
        p = latest.current;
      if (p.required !== lastRequired) {
        lastRequired = p.required;
        requestParts(p.required);
      }
      // Labels can change on their own (e.g. numbered markers switched on) — lay them out again.
      if (p.labels !== lastLabels) {
        lastLabels = p.labels;
        labelsDirty = true;
      }
      if (p.insets !== insets) {
        const changed =
          p.insets.left !== insets.left ||
          p.insets.right !== insets.right ||
          p.insets.top !== insets.top ||
          p.insets.bottom !== insets.bottom;
        insets = p.insets;
        if (changed) applyInsets();
      }
      const renderChanged = p.render !== lastRender;
      let forceWrite = false;
      if (renderChanged || p.spatialGroups !== lastGroups) {
        if (p.spatialGroups)
          computeSpatialOffsets(parts, visibleIndices(p.render), p.spatialGroups, spatialBase);
        else spatialBase.fill(0);
        lastGroups = p.spatialGroups;
        forceWrite = true;
      }
      const inventoryKey = p.inventory.join(",");
      if (inventoryKey !== lastInventoryKey || Math.abs(camera.aspect - invAspect) > 0.01) {
        layoutInventory(p.inventory);
        lastInventoryKey = inventoryKey;
        invAspect = camera.aspect;
        forceWrite = true;
        if (p.mode === "inventory" && wasInventory) frameInventory();
      }
      const sTarget = p.mode === "spatial" && p.spatialGroups ? p.explode : 0;
      const iTarget = p.mode === "inventory" ? 1 : 0;
      if (p.mode === "inventory" && !wasInventory) {
        preInventory = handle.getCamera();
        frameInventory();
        controls.autoRotate = false;
      } else if (p.mode !== "inventory" && wasInventory && preInventory) {
        handle.setCamera(preInventory);
        preInventory = null;
      }
      wasInventory = p.mode === "inventory";
      if (sTarget !== lastSTarget) {
        lastSTarget = sTarget;
        fitAt = performance.now() + 380;
      }
      const snap = p.reducedMotion;
      let moving = false;
      if (Math.abs(sT - sTarget) > 0.0005) {
        sT = snap ? sTarget : T.MathUtils.damp(sT, sTarget, 8, dt);
        moving = true;
      } else sT = sTarget;
      if (Math.abs(iT - iTarget) > 0.0005) {
        iT = snap ? iTarget : T.MathUtils.damp(iT, iTarget, 7, dt);
        moving = true;
      } else iT = iTarget;
      if (renderChanged || moving || forceWrite) {
        writeState(p.render);
        lastRender = p.render;
      }
      // Keep an expanding spatial explosion in frame once the slider settles.
      if (fitAt && performance.now() > fitAt && !moving) {
        fitAt = 0;
        if (p.mode === "spatial") {
          const vis = visibleIndices(p.render);
          if (vis.length) {
            const box = boxOf(vis, true);
            const dir = currentDir();
            const need = fitDistance(box, dir);
            const have = camera.position.distanceTo(controls.target);
            if (need > have * 1.04) frameBox(box, dir);
          }
        }
      }
      if (tween) {
        const t = Math.min(1, (performance.now() - tween.start) / tween.dur);
        const e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
        camera.position.lerpVectors(tween.p0, tween.p1, e);
        controls.target.lerpVectors(tween.t0, tween.t1, e);
        if (t >= 1) tween = null;
        dirty = true;
      }
      const inventoryish = iT > 0.8;
      controls.enableRotate = !inventoryish;
      controls.mouseButtons.LEFT = inventoryish ? T.MOUSE.PAN : T.MOUSE.ROTATE;
      controls.touches.ONE = inventoryish ? T.TOUCH.PAN : T.TOUCH.ROTATE;
      markers.visible = iT > 0.75;
      controls.autoRotate = p.autoRotate && p.mode !== "inventory" && !tween;
      controls.autoRotateSpeed = 0.65;
      controls.update();
      if (controls.autoRotate) dirty = true;
      if (hoverQueued) {
        const q = hoverQueued;
        hoverQueued = null;
        const rect = el.getBoundingClientRect();
        const found = pickAt(q.x, q.y, false);
        hover.hidden = found < 0;
        canvas.style.cursor = found < 0 ? "grab" : "pointer";
        if (found >= 0) {
          hover.textContent = p.nameOf(found);
          const x = q.x - rect.left,
            y = q.y - rect.top;
          hover.style.left = `${Math.max(8, Math.min(x + 14, el.clientWidth - 260))}px`;
          hover.style.top = `${Math.max(8, Math.min(y + 18, el.clientHeight - 55))}px`;
        }
      }
      if (dirty) {
        renderer.render(scene, camera);
        targets = [];
        if (iT > 0.45) {
          for (let i = 0; i < n; i++) {
            if (data[i * 4 + 3]! < PICKABLE || !partLoaded[i]) continue;
            const b = parts[i]!.bounds;
            let left = Infinity,
              right = -Infinity,
              top = Infinity,
              bottom = -Infinity;
            for (let corner = 0; corner < 8; corner++) {
              projected
                .set(
                  b[corner & 1 ? 1 : 0][0] + data[i * 4]!,
                  b[corner & 2 ? 1 : 0][1] + data[i * 4 + 1]!,
                  b[corner & 4 ? 1 : 0][2] + data[i * 4 + 2]!,
                )
                .project(camera);
              const x = ((projected.x + 1) * el.clientWidth) / 2,
                y = ((1 - projected.y) * el.clientHeight) / 2;
              left = Math.min(left, x);
              right = Math.max(right, x);
              top = Math.min(top, y);
              bottom = Math.max(bottom, y);
            }
            projected
              .set(
                centers[i * 3]! + data[i * 4]!,
                centers[i * 3 + 1]! + data[i * 4 + 1]!,
                centers[i * 3 + 2]! + data[i * 4 + 2]!,
              )
              .project(camera);
            if (projected.z < -1 || projected.z > 1) continue;
            targets.push({
              index: i,
              x: ((projected.x + 1) * el.clientWidth) / 2,
              y: ((1 - projected.y) * el.clientHeight) / 2,
              left,
              right,
              top,
              bottom,
            });
          }
        }
        labelsDirty = true;
        const q = camera.quaternion;
        listeners.forEach((l) => l([q.x, q.y, q.z, q.w]));
        dirty = false;
      }
      if (labelsDirty) {
        updateLabels();
        labelsDirty = false;
      }
    };

    const handle: ViewerHandle = {
      // Any explicit camera command cancels the pending "restore after inventory" camera.
      focus(list, opts) {
        if (!list.length) return;
        preInventory = null;
        const box = targetBoxOf(list);
        if (opts?.context?.length && !box.isEmpty()) {
          const ctx = targetBoxOf(opts.context).getSize(new T.Vector3()).multiplyScalar(0.8);
          const c = box.getCenter(new T.Vector3());
          const half = box.getSize(new T.Vector3()).max(ctx).multiplyScalar(0.5);
          box.set(c.clone().sub(half), c.clone().add(half));
        }
        frameBox(box, currentDir());
      },
      frame(list, view, opts) {
        preInventory = null;
        const box = list.length
          ? targetBoxOf(list, opts?.includeHidden)
          : new T.Box3(new T.Vector3(-0.3, 0, -0.15), new T.Vector3(0.3, 1.73, 0.15));
        const margin = opts?.margin ?? 1;
        if (margin !== 1 && !box.isEmpty()) {
          const c = box.getCenter(new T.Vector3());
          const half = box.getSize(new T.Vector3()).multiplyScalar(margin / 2);
          box.set(c.clone().sub(half), c.clone().add(half));
        }
        frameBox(box, view ? presetDir(view) : currentDir());
      },
      setView(view) {
        preInventory = null;
        const d = camera.position.distanceTo(controls.target);
        tweenTo(
          controls.target.clone().addScaledVector(presetDir(view), d),
          controls.target.clone(),
        );
      },
      orbit(az, pol) {
        const offset = camera.position.clone().sub(controls.target);
        const sph = new T.Spherical().setFromVector3(offset);
        sph.theta += az;
        sph.phi = T.MathUtils.clamp(sph.phi + pol, 0.001, Math.PI - 0.001);
        tweenTo(
          controls.target.clone().add(new T.Vector3().setFromSpherical(sph)),
          controls.target.clone(),
          160,
        );
      },
      zoom(f) {
        const offset = camera.position.clone().sub(controls.target);
        const d = T.MathUtils.clamp(
          offset.length() * f,
          controls.minDistance,
          controls.maxDistance,
        );
        tweenTo(controls.target.clone().add(offset.setLength(d)), controls.target.clone(), 180);
      },
      pan(fx, fy) {
        const d = camera.position.distanceTo(controls.target);
        const span = 2 * d * Math.tan(T.MathUtils.degToRad(camera.fov / 2));
        const right = new T.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
        const upv = new T.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
        const move = right.multiplyScalar(fx * span).add(upv.multiplyScalar(fy * span));
        tweenTo(camera.position.clone().add(move), controls.target.clone().add(move), 160);
      },
      getCamera() {
        return {
          position: camera.position.toArray() as [number, number, number],
          target: controls.target.toArray() as [number, number, number],
        };
      },
      setCamera(s) {
        tweenTo(new T.Vector3(...s.position), new T.Vector3(...s.target));
      },
      subscribeCamera(l) {
        listeners.add(l);
        const q = camera.quaternion;
        l([q.x, q.y, q.z, q.w]);
        return () => listeners.delete(l);
      },
      retry() {
        chunkState.forEach((s, i) => {
          if (s === "error") chunkState[i] = "idle";
        });
        if (lastRequired) requestParts(lastRequired);
      },
    };
    api.current = handle;
    animate();

    const contextLost = (e: Event) => {
      e.preventDefault();
      latest.current.onError(
        "context",
        "The 3D session was paused by your device to save resources.",
      );
    };
    canvas.addEventListener("webglcontextlost", contextLost);
    return () => {
      disposed = true;
      api.current = null;
      abort.abort();
      cancelAnimationFrame(frame);
      observer.disconnect();
      controls.dispose();
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerleave", leave);
      canvas.removeEventListener("pointerup", up);
      canvas.removeEventListener("pointercancel", cancel);
      canvas.removeEventListener("keydown", keydown);
      canvas.removeEventListener("webglcontextlost", contextLost);
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
      env.dispose();
      bgTexture.dispose();
      partTexture.dispose();
      selTexture.dispose();
      markerGeometry.dispose();
      markerMaterial.dispose();
      listeners.clear();
      hover.remove();
      labelLayer.remove();
      renderer.dispose();
      canvas.remove();
    };
  }, [parts, chunks]);

  return <div className="scene" ref={host} />;
});

export default AnatomyViewer;
