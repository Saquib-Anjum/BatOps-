import { readdir, readFile } from "node:fs/promises";
import type { PGlite } from "@electric-sql/pglite";

export async function migrateFixture(db: PGlite) {
  const root = new URL(
    "../../../packages/database/prisma/migrations/",
    import.meta.url,
  );
  for (const name of (await readdir(root))
    .filter((n) => /^\d+_/.test(n))
    .sort()) {
    await db.exec(
      await readFile(new URL(`${name}/migration.sql`, root), "utf8"),
    );
  }
}
