import { PATHWAYS } from "../content/catalogue";
import { mergeDocs, mergePathway, stableKey } from "./merge";
import { migrateDoc, parseDoc } from "./migrate";
import { emptyDoc, type PathwayProgress, type ProgressDoc } from "./model";

/**
 * Progress store: local-first, synchronised to the account when signed in.
 *
 *  - Every meaningful change is written to this device at once (localStorage, per owner).
 *  - Signed in, changes are pushed to the account after a short debounce, or immediately on
 *    Save & Exit. The status only says "saved to your account" after the server confirms.
 *  - On sign-in, this device's anonymous progress and the account's are merged (no duplicates,
 *    completions kept, explicit resets respected, newest resume position wins).
 *
 * Remote calls are injected so tests and the QA harness can run without a server.
 */

export type SaveState =
  | { kind: "idle" }
  | { kind: "device" } // saved on this device only (signed out)
  | { kind: "pending" } // saved on this device, account sync queued
  | { kind: "saving" }
  | { kind: "saved"; at: string } // confirmed by the server
  | { kind: "error"; message: string }; // saved on this device; account sync failed

export interface RemoteProgress {
  load(): Promise<{ pathways: Record<string, PathwayProgress> }>;
  save(pathwayId: string, progress: PathwayProgress): Promise<{ progress: PathwayProgress }>;
  /** Told about account-sync failures (the store itself falls back to this device). */
  onError?(operation: "load" | "save", error: unknown): void;
}

const ANON = "anon";
const key = (owner: string) => `jua.anatomy.pathways.v1:${owner}`;
const PUSH_DELAY = 1500;

function readLocal(owner: string): ProgressDoc {
  try {
    const raw = window.localStorage.getItem(key(owner));
    return raw ? parseDoc(JSON.parse(raw)) : emptyDoc();
  } catch {
    return emptyDoc();
  }
}

function writeLocal(owner: string, doc: ProgressDoc): boolean {
  try {
    window.localStorage.setItem(key(owner), JSON.stringify(doc));
    return true;
  } catch {
    return false;
  }
}

export class ProgressStore {
  private owner = ANON;
  private signedIn = false;
  private doc: ProgressDoc = emptyDoc();
  private status: SaveState = { kind: "idle" };
  private loaded = false;
  private dirty = new Set<string>();
  private timer: ReturnType<typeof setTimeout> | null = null;
  private inflight: Promise<void> | null = null;
  private listeners = new Set<() => void>();
  private snapshot: { doc: ProgressDoc; status: SaveState; loaded: boolean; signedIn: boolean } = {
    doc: this.doc,
    status: this.status,
    loaded: false,
    signedIn: false,
  };

  constructor(
    private remote: RemoteProgress | null,
    private now: () => string = () => new Date().toISOString(),
  ) {}

  subscribe = (l: () => void) => {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  };

  getSnapshot = () => this.snapshot;

  private emit() {
    this.snapshot = {
      doc: this.doc,
      status: this.status,
      loaded: this.loaded,
      signedIn: this.signedIn,
    };
    this.listeners.forEach((l) => l());
  }

  /** Switch to an owner (user id, or null when signed out) and load/sync their progress. */
  async open(userId: string | null): Promise<void> {
    const owner = userId ?? ANON;
    if (owner === this.owner && this.loaded) return;
    if (this.timer) clearTimeout(this.timer);
    this.owner = owner;
    this.signedIn = !!userId;
    this.dirty.clear();
    this.doc = migrateDoc(readLocal(owner), PATHWAYS, this.now());
    this.loaded = true;
    this.status = this.signedIn ? { kind: "idle" } : { kind: "device" };
    this.emit();
    if (this.signedIn) await this.sync();
  }

  /** Pull the account's progress, merge with this device (and anonymous progress), push back. */
  async sync(): Promise<void> {
    if (!this.signedIn || !this.remote) return;
    const owner = this.owner;
    this.status = { kind: "saving" };
    this.emit();
    try {
      const remote = await this.remote.load();
      if (owner !== this.owner) return;
      const remoteDoc = parseDoc({ pathways: remote.pathways });
      const anon = readLocal(ANON);
      const merged = migrateDoc(
        mergeDocs(mergeDocs(this.doc, anon), remoteDoc),
        PATHWAYS,
        this.now(),
      );
      this.doc = merged;
      writeLocal(owner, merged);
      for (const [id, p] of Object.entries(merged.pathways))
        if (stableKey(p) !== stableKey(remoteDoc.pathways[id])) this.dirty.add(id);
      if (this.dirty.size) await this.push();
      else this.status = { kind: "saved", at: this.now() };
      // Anonymous progress now lives in the account; clear it only after a confirmed save.
      if (this.status.kind === "saved" && Object.keys(anon.pathways).length)
        try {
          window.localStorage.removeItem(key(ANON));
        } catch {
          /* ignore */
        }
    } catch (error) {
      this.remote?.onError?.("load", error);
      if (owner === this.owner)
        this.status = {
          kind: "error",
          message: "Your account progress couldn't be loaded. Progress is saved on this device.",
        };
    }
    this.emit();
  }

  get(pathwayId: string): PathwayProgress | undefined {
    return this.doc.pathways[pathwayId];
  }

  /**
   * Apply a meaningful change (completion, resume position, reset, explicit exit). Returns false
   * if nothing changed. Local save is immediate; the account sync is debounced.
   */
  update(pathwayId: string, fn: (p: PathwayProgress) => PathwayProgress): boolean {
    const before = this.doc.pathways[pathwayId] ?? {
      pathwayId,
      contentVersion: PATHWAYS.find((p) => p.id === pathwayId)?.version ?? "0",
      modules: {},
      updatedAt: new Date(0).toISOString(),
    };
    const after = fn(before);
    if (after === before || stableKey(after) === stableKey(before)) return false;
    const next = { ...after, updatedAt: this.now() };
    this.doc = { ...this.doc, pathways: { ...this.doc.pathways, [pathwayId]: next } };
    const ok = writeLocal(this.owner, this.doc);
    if (this.signedIn && this.remote) {
      this.dirty.add(pathwayId);
      this.status = { kind: "pending" };
      if (this.timer) clearTimeout(this.timer);
      this.timer = setTimeout(() => void this.push(), PUSH_DELAY);
    } else {
      this.status = ok
        ? { kind: "device" }
        : { kind: "error", message: "This browser could not save your progress." };
    }
    this.emit();
    return true;
  }

  /** Push queued changes now (Save & Exit, retry). Resolves when the account confirms or fails. */
  async flush(): Promise<SaveState> {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    if (this.inflight) await this.inflight;
    if (this.dirty.size) await this.push();
    return this.status;
  }

  private async push(): Promise<void> {
    if (!this.remote || !this.signedIn) return;
    if (this.inflight) {
      await this.inflight;
      if (!this.dirty.size) return;
    }
    const owner = this.owner;
    const ids = [...this.dirty];
    this.dirty.clear();
    this.status = { kind: "saving" };
    this.emit();
    const run = (async () => {
      try {
        for (const id of ids) {
          const local = this.doc.pathways[id];
          if (!local) continue;
          const { progress } = await this.remote!.save(id, local);
          if (owner !== this.owner) return;
          // Keep anything that changed locally while the request was in flight.
          const merged = mergePathway(this.doc.pathways[id] ?? progress, progress);
          this.doc = { ...this.doc, pathways: { ...this.doc.pathways, [id]: merged } };
          writeLocal(owner, this.doc);
        }
        if (owner === this.owner)
          this.status = this.dirty.size ? { kind: "pending" } : { kind: "saved", at: this.now() };
      } catch (error) {
        this.remote?.onError?.("save", error);
        if (owner !== this.owner) return;
        for (const id of ids) this.dirty.add(id);
        this.status = {
          kind: "error",
          message:
            "Couldn't save to your account. Your progress is safe on this device — try again.",
        };
      }
    })();
    this.inflight = run;
    await run;
    this.inflight = null;
    this.emit();
  }
}
