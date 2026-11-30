/*
 * Upload the Histology Lab's WebP derivatives from .histology-media/ (written by
 * build_derivatives.py) to the public "histology" storage bucket.
 *
 * Run after `npx supabase db push` (migration 20261130120000_histology_media_bucket):
 *
 *   bun scripts/histology/upload-media.ts            # preview: what is missing
 *   bun scripts/histology/upload-media.ts --apply    # upload the missing objects
 *   bun scripts/histology/upload-media.ts --verify   # check every public URL
 *
 * --apply needs SUPABASE_URL and SUPABASE_SECRET_KEY (or SUPABASE_SERVICE_ROLE_KEY); Bun reads
 * them from .env. --verify needs no key: it requests each public URL and compares the size and
 * type with scripts/histology/derivatives.json.
 *
 * Safe to re-run. Object keys are versioned (<asset-id>/v<version>/<size>.webp), so an object
 * that already exists with the right size is skipped, and one with a different size is reported
 * and never overwritten — bump the asset's version instead.
 */
import { stat, readFile } from "node:fs/promises";
import { join } from "node:path";
import { createClient } from "@supabase/supabase-js";

interface MediaFile {
  path: string;
  url: string;
  bytes: number;
}
interface Manifest {
  bucket: string;
  mediaBase: string;
  sets: Record<string, Record<"icon" | "thumb" | "preview" | "full", MediaFile>>;
}

const MEDIA_DIR = ".histology-media";
const SIZES = ["icon", "thumb", "preview", "full"] as const;
const apply = process.argv.includes("--apply");
const verify = process.argv.includes("--verify");

const manifest = JSON.parse(
  await readFile("scripts/histology/derivatives.json", "utf8"),
) as Manifest;
const files: MediaFile[] = Object.values(manifest.sets).flatMap((set) => SIZES.map((s) => set[s]));

/** Run `task` over `items` with at most `limit` in flight. */
async function pool<T>(items: T[], limit: number, task: (item: T) => Promise<void>) {
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (next < items.length) await task(items[next++]!);
    }),
  );
}

if (verify) {
  const problems: string[] = [];
  await pool(files, 8, async (f) => {
    const res = await fetch(f.url, { method: "HEAD" });
    const length = Number(res.headers.get("content-length"));
    const type = res.headers.get("content-type") ?? "";
    if (!res.ok) problems.push(`${res.status} ${f.url}`);
    else if (length !== f.bytes) problems.push(`size ${length} ≠ ${f.bytes}: ${f.url}`);
    else if (!type.startsWith("image/webp")) problems.push(`type ${type}: ${f.url}`);
  });
  console.log(
    `${files.length - problems.length}/${files.length} public URLs serve the expected file.`,
  );
  for (const p of problems.sort()) console.log(`  ✗ ${p}`);
  process.exit(problems.length ? 1 : 0);
}

// ---------------------------------------------------------------- local files must match the manifest
const localProblems: string[] = [];
for (const f of files) {
  const info = await stat(join(MEDIA_DIR, f.path)).catch(() => null);
  if (!info) localProblems.push(`missing ${MEDIA_DIR}/${f.path}`);
  else if (info.size !== f.bytes) localProblems.push(`size ${info.size} ≠ ${f.bytes}: ${f.path}`);
}
if (localProblems.length) {
  console.error(
    `Local media does not match scripts/histology/derivatives.json — rebuild with build_derivatives.py:`,
  );
  for (const p of localProblems) console.error(`  ${p}`);
  process.exit(1);
}

const url = process.env["SUPABASE_URL"];
const key = process.env["SUPABASE_SECRET_KEY"] || process.env["SUPABASE_SERVICE_ROLE_KEY"];
if (!url || !key) {
  console.error("Set SUPABASE_URL and SUPABASE_SECRET_KEY first.");
  process.exit(1);
}
const expectedBase = `${url.replace(/\/$/, "")}/storage/v1/object/public/${manifest.bucket}`;
if (manifest.mediaBase !== expectedBase) {
  console.error(
    `derivatives.json points at ${manifest.mediaBase}, but SUPABASE_URL is ${url}.\n` +
      `Run: python3 scripts/histology/build_derivatives.py --gen-only`,
  );
  process.exit(1);
}

const supabase = createClient(url, key, { auth: { persistSession: false } });
const storage = supabase.storage.from(manifest.bucket);
const { error: bucketError } = await supabase.storage.getBucket(manifest.bucket);
if (bucketError) {
  console.error(
    `Bucket "${manifest.bucket}" is not available (${bucketError.message}).\n` +
      `Run \`npx supabase db push\` first (migration 20261130120000_histology_media_bucket).`,
  );
  process.exit(1);
}

// ---------------------------------------------------------------- what is already uploaded
const remote = new Map<string, number>();
const prefixes = [...new Set(files.map((f) => f.path.slice(0, f.path.lastIndexOf("/"))))];
await pool(prefixes, 6, async (prefix) => {
  const { data, error } = await storage.list(prefix, { limit: 100 });
  if (error) throw error;
  for (const o of data ?? []) remote.set(`${prefix}/${o.name}`, Number(o.metadata?.["size"] ?? -1));
});

const missing = files.filter((f) => !remote.has(f.path));
const conflicts = files.filter((f) => remote.has(f.path) && remote.get(f.path) !== f.bytes);
const megabytes = (xs: MediaFile[]) => (xs.reduce((n, f) => n + f.bytes, 0) / 1e6).toFixed(1);
console.log(
  `${files.length} objects: ${files.length - missing.length - conflicts.length} already uploaded, ` +
    `${missing.length} missing (${megabytes(missing)} MB), ${conflicts.length} with a different size.`,
);
for (const f of conflicts)
  console.log(
    `  ✗ ${f.path} is ${remote.get(f.path)} bytes in storage, ${f.bytes} locally — bump the asset version instead of overwriting.`,
  );
if (!apply) {
  if (missing.length) console.log("Preview only — run with --apply to upload.");
  process.exit(conflicts.length ? 1 : 0);
}

let done = 0;
await pool(missing, 4, async (f) => {
  const body = await readFile(join(MEDIA_DIR, f.path));
  const { error } = await storage.upload(f.path, body, {
    contentType: "image/webp",
    cacheControl: "31536000",
    upsert: false,
  });
  if (error) throw new Error(`${f.path}: ${error.message}`);
  done += 1;
  if (done % 20 === 0 || done === missing.length)
    console.log(`  uploaded ${done}/${missing.length}`);
});
console.log(`Done. Check the public URLs with: bun scripts/histology/upload-media.ts --verify`);
process.exit(conflicts.length ? 1 : 0);
