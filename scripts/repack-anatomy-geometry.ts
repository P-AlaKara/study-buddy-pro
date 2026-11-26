/**
 * Re-chunk the BodyParts3D geometry by body region, side and tissue layer so the Anatomy Lab
 * downloads only what a scene shows (e.g. the right lower limb's muscles) instead of the whole body.
 *
 * Lossless: every mesh's position, normal and index bytes are copied unchanged, and the script
 * verifies each one byte-for-byte against the source chunks before writing anything. Names,
 * identifiers, concepts and system groupings in the manifest are untouched.
 *
 * Run from the repo root:  bun scripts/repack-anatomy-geometry.ts
 */
import { readFileSync, writeFileSync, unlinkSync, existsSync } from "node:fs";
import { gunzipSync, gzipSync } from "node:zlib";
import { buildCatalog } from "../src/features/anatomy-lab/catalog/catalog";
import { primaryRegion } from "../src/features/anatomy-lab/catalog/regions";
import type { Atlas, SystemId } from "../src/features/anatomy-lab/engine/anatomy";

const DIR = "public/models/anatomy";
const MANIFEST = `${DIR}/atlas.json`;
const PACKING = "medley-region-packs-1";

const atlas = JSON.parse(readFileSync(MANIFEST, "utf8")) as Atlas & { packing?: string };
const catalog = buildCatalog(atlas);

const LAYER: Record<SystemId, string> = {
  skeletal: "frame",
  connective: "frame",
  integumentary: "frame",
  muscular: "muscle",
  arterial: "vessels",
  venous: "vessels",
  cardiac: "viscera",
  respiratory: "viscera",
  digestive: "viscera",
  urinary: "viscera",
  reproductive: "viscera",
  endocrine: "viscera",
  lymphatic: "viscera",
  nervous: "viscera",
  sensory: "viscera",
};

// 1. Read every source chunk once.
const sources = atlas.chunks.map((c) => {
  const path = `public${c.gzip ?? c.url}`;
  const raw = readFileSync(path);
  const buf = c.gzip ? gunzipSync(raw) : raw;
  if (buf.byteLength !== c.bytes)
    throw new Error(`${path}: expected ${c.bytes} bytes, got ${buf.byteLength}`);
  return buf;
});
const slice = (chunk: number, offset: number, length: number) =>
  sources[chunk]!.subarray(offset, offset + length);

// 2. Assign each part to a pack.
const keyOf = (i: number) => {
  const f = catalog.features[i]!;
  const region = primaryRegion(f, catalog.landmarks) ?? "body";
  const limb = region === "upper-limb" || region === "lower-limb";
  const side = limb ? (f.side === "left" ? "-l" : "-r") : "";
  return `${region}${side}-${LAYER[catalog.parts[i]!.system]}`;
};
const packs = new Map<string, number[]>();
atlas.parts.forEach((_, i) => {
  const k = keyOf(i);
  packs.set(k, [...(packs.get(k) ?? []), i]);
});

// 3. Build the new buffers (4-byte aligned segments).
const align = (n: number) => (n + 3) & ~3;
const keys = [...packs.keys()].sort();
const newChunks: Atlas["chunks"] = [];
const newParts = atlas.parts.map((p) => ({ ...p }));
const buffers: Buffer[] = [];
const zipped: Buffer[] = [];
keys.forEach((key, ci) => {
  const list = packs.get(key)!;
  let size = 0;
  for (const i of list) {
    const p = atlas.parts[i]!;
    size = align(size + p.vertexCount * 12);
    size = align(size + p.vertexCount * 6);
    size = align(size + p.indexCount * 4);
  }
  const out = Buffer.alloc(size);
  let at = 0;
  for (const i of list) {
    const p = atlas.parts[i]!;
    const q = newParts[i]!;
    q.chunk = ci;
    q.positions = at;
    slice(p.chunk, p.positions, p.vertexCount * 12).copy(out, at);
    at = align(at + p.vertexCount * 12);
    q.normals = at;
    slice(p.chunk, p.normals, p.vertexCount * 6).copy(out, at);
    at = align(at + p.vertexCount * 6);
    q.indices = at;
    slice(p.chunk, p.indices, p.indexCount * 4).copy(out, at);
    at = align(at + p.indexCount * 4);
  }
  buffers.push(out);
  const gz = gzipSync(out, { level: 9 });
  newChunks.push({
    url: `/models/anatomy/${key}.bin`,
    bytes: out.byteLength,
    gzip: `/models/anatomy/${key}.bin.gz`,
    gzipBytes: gz.byteLength,
  });
  zipped.push(gz);
});

// 4. Verify every mesh byte-for-byte (after a gzip round trip) before touching the repo.
let verified = 0;
const unzipped = keys.map((key, ci) => {
  const round = gunzipSync(zipped[ci]!);
  if (!round.equals(buffers[ci]!)) throw new Error(`${key}: gzip round trip mismatch`);
  return round;
});
atlas.parts.forEach((p, i) => {
  const q = newParts[i]!;
  const a = unzipped[q.chunk]!;
  const same =
    a
      .subarray(q.positions, q.positions + p.vertexCount * 12)
      .equals(slice(p.chunk, p.positions, p.vertexCount * 12)) &&
    a
      .subarray(q.normals, q.normals + p.vertexCount * 6)
      .equals(slice(p.chunk, p.normals, p.vertexCount * 6)) &&
    a
      .subarray(q.indices, q.indices + p.indexCount * 4)
      .equals(slice(p.chunk, p.indices, p.indexCount * 4));
  if (!same) throw new Error(`${p.id} (${p.name}): bytes differ after repacking`);
  if (q.positions % 4 || q.normals % 2 || q.indices % 4) throw new Error(`${p.id}: misaligned`);
  verified++;
});

// 5. Write the new chunks and manifest, then remove the old chunk files.
const oldFiles = atlas.chunks.map((c) => `public${c.gzip ?? c.url}`);
keys.forEach((key, ci) => writeFileSync(`${DIR}/${key}.bin.gz`, zipped[ci]!));
const manifest = { ...atlas, parts: newParts, chunks: newChunks, packing: PACKING };
writeFileSync(MANIFEST, JSON.stringify(manifest));
const keep = new Set(newChunks.map((c) => `public${c.gzip}`));
for (const f of oldFiles) if (!keep.has(f) && existsSync(f)) unlinkSync(f);

const total = newChunks.reduce((n, c) => n + (c.gzipBytes ?? 0), 0);
console.log(
  `Verified ${verified}/${atlas.parts.length} meshes; ${newChunks.length} packs, ${(total / 1048576).toFixed(1)} MB gzip.`,
);
for (const [i, c] of newChunks.entries())
  console.log(
    `  ${keys[i]!.padEnd(28)} ${String(packs.get(keys[i]!)!.length).padStart(4)} meshes  ${((c.gzipBytes ?? 0) / 1024).toFixed(0).padStart(6)} KB`,
  );
