// A throwaway PostgreSQL 17 (the version production runs) for database tests.
// It applies the real migration chain from supabase/migrations on top of small
// stand-ins for what Supabase provides (roles, auth/storage schemas, the
// realtime publication), so the SQL under test is exactly what ships.
import EmbeddedPostgres from "embedded-postgres";
import postgres from "postgres";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const MIGRATIONS_DIR = fileURLToPath(new URL("../../supabase/migrations", import.meta.url));

// What a Supabase project has before any migration runs.
const SUPABASE_STUBS = `
  CREATE ROLE anon NOLOGIN;
  CREATE ROLE authenticated NOLOGIN;
  CREATE ROLE service_role NOLOGIN BYPASSRLS;
  GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;
  ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO anon, authenticated, service_role;
  ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO anon, authenticated, service_role;
  ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON FUNCTIONS TO anon, authenticated, service_role;

  CREATE SCHEMA auth;
  CREATE TABLE auth.users (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), email text);
  CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE
    AS $$ SELECT NULLIF(current_setting('request.jwt.claim.sub', true), '')::uuid $$;

  CREATE SCHEMA storage;
  CREATE TABLE storage.buckets (
    id text PRIMARY KEY, name text NOT NULL, public boolean DEFAULT false,
    file_size_limit bigint, allowed_mime_types text[]
  );
  CREATE TABLE storage.objects (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(), bucket_id text, name text, owner uuid
  );
  ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
  CREATE FUNCTION storage.foldername(name text) RETURNS text[] LANGUAGE sql IMMUTABLE
    AS $$ SELECT string_to_array(name, '/') $$;

  CREATE PUBLICATION supabase_realtime;
`;

export interface TestDatabase {
  /** Superuser connection (owner of everything, like the migration role). */
  sql: postgres.Sql;
  /** A new connection pool (for concurrency tests). */
  pool(max: number): postgres.Sql;
  /** Migration file names in apply order. */
  migrations: string[];
  /** Apply migrations whose file name is <= `upTo` (inclusive); returns those applied. */
  migrateTo(upTo?: string): Promise<string[]>;
  stop(): Promise<void>;
}

async function freePort(): Promise<number> {
  return new Promise((resolvePort, reject) => {
    const server = createServer();
    server.unref();
    server.on("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      const port = typeof address === "object" && address ? address.port : 0;
      server.close(() => resolvePort(port));
    });
  });
}

export async function startTestDatabase(): Promise<TestDatabase> {
  const dir = mkdtempSync(join(tmpdir(), "jua-pg-"));
  const port = await freePort();
  const password = "test";
  const pg = new EmbeddedPostgres({
    databaseDir: join(dir, "data"),
    port,
    user: "postgres",
    password,
    persistent: false,
    // bun does not run the binary package's install script (which creates the
    // library symlinks); recreate them on start instead.
    autoRehydrateSymlinks: true,
    onLog: () => {},
    onError: () => {},
  });
  await pg.initialise();
  await pg.start();
  await pg.createDatabase("jua");

  const url = `postgres://postgres:${password}@127.0.0.1:${port}/jua`;
  const pools: postgres.Sql[] = [];
  const pool = (max: number) => {
    const sql = postgres(url, { max, onnotice: () => {} });
    pools.push(sql);
    return sql;
  };
  const sql = pool(4);
  // Migration files carry their own BEGIN/COMMIT: run them on one connection.
  const migrator = pool(1);
  await migrator.unsafe(SUPABASE_STUBS);

  const migrations = readdirSync(MIGRATIONS_DIR)
    .filter((name: string) => name.endsWith(".sql"))
    .sort();
  const applied = new Set<string>();

  return {
    sql,
    pool,
    migrations,
    async migrateTo(upTo) {
      const done: string[] = [];
      for (const name of migrations) {
        if (applied.has(name)) continue;
        if (upTo && name > upTo) break;
        try {
          await migrator.unsafe(readFileSync(join(MIGRATIONS_DIR, name), "utf8"));
        } catch (error) {
          throw new Error(`Migration ${name} failed: ${(error as Error).message}`);
        }
        applied.add(name);
        done.push(name);
      }
      return done;
    },
    async stop() {
      await Promise.all(pools.map((p) => p.end({ timeout: 2 })));
      await pg.stop();
      rmSync(dir, { recursive: true, force: true });
    },
  };
}
