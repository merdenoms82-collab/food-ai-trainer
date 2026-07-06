/**
 * Validates all URLs in recipePhotoUrls and reports the worklist of recipe IDs
 * that still need photos.
 *
 * Usage: node scripts/check-photo-urls.mjs
 */

import { readdir } from "fs/promises";
import { resolve, join } from "path";
import { pathToFileURL } from "url";

const __dirname = new URL(".", import.meta.url).pathname.replace(/^\/([A-Z]:)/, "$1");
const ROOT = resolve(__dirname, "..");

// ── Load photo map ────────────────────────────────────────────────────────────
const { recipePhotoUrls } = await import(
  pathToFileURL(join(ROOT, "src/data/recipePhotos.js")).href
);

// ── Collect all recipe IDs from category files ────────────────────────────────
const RECIPES_DIR = join(ROOT, "src/data/recipes");
const files = (await readdir(RECIPES_DIR)).filter(
  (f) => f.endsWith(".js") && !f.startsWith("generated")
);

const allIds = [];
for (const file of files) {
  const mod = await import(pathToFileURL(join(RECIPES_DIR, file)).href);
  for (const exported of Object.values(mod)) {
    if (Array.isArray(exported)) {
      for (const recipe of exported) {
        if (recipe?.id) allIds.push(recipe.id);
      }
    }
  }
}

const totalRecipes = allIds.length;
const withPhoto = Object.keys(recipePhotoUrls).length;
const worklist = allIds.filter((id) => !recipePhotoUrls[id]);

// ── HEAD-check each URL ───────────────────────────────────────────────────────
const TIMEOUT_MS = 8000;
const entries = Object.entries(recipePhotoUrls);

console.log(`\nChecking ${entries.length} photo URLs…\n`);

const failures = [];
const results = await Promise.all(
  entries.map(async ([id, url]) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      const res = await fetch(url, { method: "HEAD", signal: controller.signal });
      clearTimeout(timer);
      if (!res.ok) {
        failures.push({ id, url, status: res.status });
        return { id, ok: false, status: res.status };
      }
      return { id, ok: true, status: res.status };
    } catch (err) {
      clearTimeout(timer);
      const reason = err.name === "AbortError" ? "TIMEOUT" : err.message;
      failures.push({ id, url, status: reason });
      return { id, ok: false, status: reason };
    }
  })
);

// ── Report ────────────────────────────────────────────────────────────────────
const passed = results.filter((r) => r.ok).length;

console.log("══════════════════════════════════════════");
console.log("  URL CHECK RESULTS");
console.log("══════════════════════════════════════════");
console.log(`  Total URLs checked : ${entries.length}`);
console.log(`  Passed (2xx)       : ${passed}`);
console.log(`  Failed             : ${failures.length}`);

if (failures.length > 0) {
  console.log("\n  ❌ FAILURES:");
  for (const f of failures) {
    console.log(`     [${f.status}] ${f.id}`);
    console.log(`            ${f.url}`);
  }
} else {
  console.log("\n  ✅ All URLs passed.");
}

console.log("\n══════════════════════════════════════════");
console.log("  COVERAGE");
console.log("══════════════════════════════════════════");
console.log(`  Total recipes      : ${totalRecipes}`);
console.log(`  Have photo         : ${withPhoto}`);
console.log(`  Need photo         : ${worklist.length}`);
console.log(`  (${withPhoto} + ${worklist.length} = ${withPhoto + worklist.length})`);

console.log("\n  📋 WORKLIST — recipe IDs needing photos:");
for (const id of worklist) {
  console.log(`     ${id}`);
}

console.log("");
