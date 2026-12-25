// Case bank migration tests: 20261223120000_case_workbenches.sql run against a
// real PostgreSQL 17 with the full migration chain applied (see
// gamification/pg-harness.ts). Run with `npm run test:case-bank`.
import * as assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { SEED_CASES } from "../src/features/case-challenge/cases/index";
import type { MedicalCase } from "../src/features/case-challenge/schema";
import { validateCase } from "../src/features/case-challenge/validator";
import { startTestDatabase } from "./gamification/pg-harness";

const BEFORE = "20261215120000_issues.sql";
const MIGRATION = "20261223120000_case_workbenches.sql";
const [untouched, withImages, edited, drafted] = SEED_CASES.map(({ id }) => id) as [
  string,
  string,
  string,
  string,
];

interface Row {
  published: MedicalCase;
  draft: MedicalCase | null;
  version: number;
}

const plain = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
const seed = (id: string) => plain(SEED_CASES.find((item) => item.id === id)!);

const db = await startTestDatabase();
let failed = false;
try {
  const { sql } = db;
  const read = async (id: string): Promise<Row> => {
    const [row] = await sql<Row[]>`
      SELECT published, draft, version FROM clinical_cases WHERE id = ${id}`;
    return row!;
  };

  await db.migrateTo(BEFORE);
  // The image upload script writes a URL into each asset.
  await sql`
    UPDATE clinical_cases
    SET published = jsonb_set(published, '{assets,0,url}', '"https://example.test/image.jpg"')
    WHERE id = ${withImages}`;
  await sql`
    UPDATE clinical_cases
    SET published = jsonb_set(published, '{actions,0,label}', '"Reworded in the studio"')
    WHERE id = ${edited}`;
  // An unpublished change to something other than the actions.
  await sql`
    UPDATE clinical_cases
    SET draft = jsonb_set(published, '{title}', '"A new title"')
    WHERE id = ${drafted}`;
  const before = new Map<string, Row>();
  for (const { id } of SEED_CASES) before.set(id, await read(id));

  assert.ok((await db.migrateTo(MIGRATION)).includes(MIGRATION));

  assert.deepEqual((await read(untouched)).published, seed(untouched));
  assert.deepEqual(validateCase((await read(untouched)).published), []);
  console.log("✓ an unedited case matches the version in the repository, and passes validation");

  const images = (await read(withImages)).published;
  assert.equal(images.assets[0]?.url, "https://example.test/image.jpg");
  assert.deepEqual(images.actions, seed(withImages).actions);
  assert.deepEqual(images.clinicalProfile, seed(withImages).clinicalProfile);
  console.log("✓ uploaded images survive the update");

  assert.deepEqual(await read(edited), before.get(edited));
  console.log("✓ a case edited in the studio is left exactly as it was");

  const { published, draft } = await read(drafted);
  assert.deepEqual(published.actions, seed(drafted).actions);
  assert.deepEqual(draft, { ...seed(drafted), title: "A new title" });
  console.log("✓ a draft that kept the original actions is updated and keeps its own changes");

  const settled = await Promise.all(SEED_CASES.map(({ id }) => read(id)));
  const file = new URL(`../supabase/migrations/${MIGRATION}`, import.meta.url);
  // One connection: the file carries its own BEGIN and COMMIT.
  await db.pool(1).unsafe(readFileSync(fileURLToPath(file), "utf8"));
  assert.deepEqual(await Promise.all(SEED_CASES.map(({ id }) => read(id))), settled);
  console.log("✓ running it twice changes nothing");
} catch (error) {
  failed = true;
  console.error(error);
} finally {
  await db.stop();
}
process.exit(failed ? 1 : 0);
