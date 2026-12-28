import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const migrationsDir = join(root, "supabase", "migrations");
const bundlePath = join(root, "supabase", "GIGO_ONE_FILE_SETUP.sql");
const rangePattern = /^(?:00(?:1[0-9]|2[0-9]|3[0-9]|4[0-9]|5[0-9]|6[0-3])|[0-9]{14})_.*\.sql$/;

function canonicalNames() {
  return readdirSync(migrationsDir).filter(name => rangePattern.test(name)).sort();
}

export function buildSupabaseBundle() {
  const current = readFileSync(bundlePath, "utf8");
  const firstMarker = current.indexOf("-- BEGIN CANONICAL MIGRATION 0010_");
  const postflight = current.indexOf("DO $gigo_postflight$");
  if (firstMarker < 0 || postflight < 0 || postflight <= firstMarker) {
    throw new Error("Existing bundle preflight/baseline-repair template could not be located safely.");
  }
  const prefix = current.slice(0, firstMarker);
  const suffix = current.slice(postflight);
  const names = canonicalNames();
  const timestamped = names.filter(name => /^[0-9]{14}_/.test(name));
  if (names.length !== 56 || !names[0].startsWith("0010_")
    || timestamped.length !== 2
    || !timestamped[0].endsWith("_harden_trigger_function_privileges.sql")
    || !timestamped[1].endsWith("_optimize_rls_auth_initplans.sql")) {
    throw new Error("Expected canonical migrations 0010-0063 plus the two timestamped security/performance migrations (56 files).");
  }
  const blocks = names.map(name => {
    const sql = readFileSync(join(migrationsDir, name), "utf8");
    if (!sql.trim()) throw new Error("Canonical migration is empty: " + name);
    return "-- ============================================================================\n"
      + "-- BEGIN CANONICAL MIGRATION " + name + "\n"
      + "-- ============================================================================\n\n"
      + sql + "\n\n"
      + "-- END CANONICAL MIGRATION " + name + "\n"
      + "-- ============================================================================\n";
  });
  return prefix + blocks.join("\n") + "\n" + suffix;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv.includes("--check")) {
    const current = readFileSync(bundlePath, "utf8");
    const marker = /-- BEGIN CANONICAL MIGRATION ([^\r\n]+)\r?\n-- =+\r?\n\r?\n([\s\S]*?)\r?\n\r?\n-- END CANONICAL MIGRATION \1/g;
    const embedded = [...current.matchAll(marker)];
    const names = canonicalNames();
    const exact = embedded.length === names.length && embedded.every((match, index) =>
      match[1] === names[index] && match[2] === readFileSync(join(migrationsDir, names[index]), "utf8")
    );
    const wrapper = current.includes("DO $gigo_preflight$") && current.includes("DO $gigo_postflight$") && /COMMIT;\s*$/.test(current);
    if (!exact || !wrapper) {
      process.stderr.write("GIGO_ONE_FILE_SETUP.sql does not exactly embed the canonical migration sequence. Run npm run db:bundle.\n");
      process.exitCode = 1;
    } else {
      process.stdout.write("Supabase one-file bundle exactly embeds canonical migrations 0010-0063 and the timestamped security/performance migrations.\n");
    }
  } else {
    writeFileSync(bundlePath, buildSupabaseBundle(), "utf8");
    process.stdout.write("Updated supabase/GIGO_ONE_FILE_SETUP.sql from canonical migrations 0010-0063 and the timestamped security/performance migrations.\n");
  }
}
