import { useEffect, useState } from "react";
import { ATLAS_MANIFEST_URL, SUPPLEMENT_MANIFEST_URLS } from "../config";
import type { Atlas, SupplementManifest } from "../engine/anatomy";
import { mergeAtlas } from "../catalog/merge";
import { buildCatalog, type Catalog } from "../catalog/catalog";
import { registerContentReferences } from "../content/resolve";
import { userMessage } from "@/lib/errors/classify";

/**
 * Shared loader for the anatomy dataset: the BodyParts3D manifest, optional supplements and the
 * canonical catalogue built from them. Used by Free Anatomy Exploration and Guided Pathways, so
 * moving between them in one visit never downloads the manifest or rebuilds the catalogue twice.
 */

export interface AnatomyData {
  atlas: Atlas;
  catalog: Catalog;
}

let cached: Promise<AnatomyData> | null = null;
let atlasCached: Promise<Atlas> | null = null;

function fetchAtlas(): Promise<Atlas> {
  if (atlasCached) return atlasCached;
  const base = fetch(ATLAS_MANIFEST_URL).then((r) => {
    if (!r.ok) throw new Error("The anatomy catalogue could not be loaded.");
    return r.json() as Promise<Atlas>;
  });
  // Supplements are optional: a failure only removes that extra geometry.
  const extras = Promise.all(
    SUPPLEMENT_MANIFEST_URLS.map((url) =>
      fetch(url)
        .then((r) => (r.ok ? (r.json() as Promise<SupplementManifest>) : null))
        .catch(() => null),
    ),
  );
  atlasCached = Promise.all([base, extras]).then(([atlas, supplements]) =>
    mergeAtlas(
      atlas,
      supplements.filter((x): x is SupplementManifest => !!x),
    ),
  );
  atlasCached.catch(() => {
    atlasCached = null;
  });
  return atlasCached;
}

/** Load (once per page session) the atlas and catalogue. A failed load can be retried. */
export function loadAnatomyData(): Promise<AnatomyData> {
  if (cached) return cached;
  cached = fetchAtlas().then(
    (atlas) =>
      new Promise<AnatomyData>((resolve) => {
        // Let the page paint first; the catalogue build is a one-off ~100–300 ms task.
        window.setTimeout(() => {
          const catalog = buildCatalog(atlas);
          registerContentReferences(catalog);
          resolve({ atlas, catalog });
        }, 30);
      }),
  );
  cached.catch(() => {
    cached = null;
  });
  return cached;
}

/**
 * React access to the dataset. `atlas` arrives before `catalog` so a landing screen can paint;
 * `retry` re-requests after a failure.
 */
export function useAnatomyData() {
  const [atlas, setAtlas] = useState<Atlas | null>(null);
  const [data, setData] = useState<AnatomyData | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let live = true;
    setError("");
    fetchAtlas()
      .then((a) => live && setAtlas(a))
      .catch(() => undefined);
    loadAnatomyData()
      .then((d) => live && setData(d))
      .catch((e: unknown) => {
        if (live) setError(userMessage(e, "The anatomy catalogue could not be loaded."));
      });
    return () => {
      live = false;
    };
  }, [attempt]);
  return {
    atlas: data?.atlas ?? atlas,
    catalog: data?.catalog ?? null,
    error,
    retry: () => setAttempt((n) => n + 1),
  };
}
