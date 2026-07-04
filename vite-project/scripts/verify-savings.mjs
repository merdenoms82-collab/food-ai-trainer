/**
 * Savings proration verification + batch validation gate.
 * Run: node scripts/verify-savings.mjs
 *
 * Section 1 — Report: before (whole-package) vs after (per-unit, staples $0)
 *   for every recipe in the live catalog.
 * Section 2 — validateBatch smoke test against the full catalog.
 *
 * Logic lives in src/engine/recipeValidator.js (no side effects on import).
 */

import { recipeSeed } from "../src/data/recipeSeed.js";
import { computeBefore, computeAfter, roundMoney, validateBatch }
  from "../src/engine/recipeValidator.js";

// Re-export so any script that imports validateBatch from here still works.
export { validateBatch };

// ── Map recipeSeed → report format ────────────────────────────────────────────
// recipeSeed uses `ingredients`; the report loop uses `ingredientLines`.
const recipes = recipeSeed.map(r => ({
  id: r.id,
  name: r.name,
  restaurantPrice: r.restaurantPrice,
  ingredientLines: r.ingredients ?? [],
}));

// ── SECTION 1: Before/after savings report ────────────────────────────────────

const rows = [];

for (const r of recipes) {
  const before        = computeBefore(r.ingredientLines);
  const after         = computeAfter(r.ingredientLines);
  const beforeSavings = roundMoney(r.restaurantPrice - before.total);
  const afterSavings  = roundMoney(r.restaurantPrice - after.total);
  const delta         = roundMoney(afterSavings - beforeSavings);

  const flags = [];
  if (beforeSavings < 0)                          flags.push("WAS-NEG");
  if (afterSavings  < 0)                          flags.push("STILL-NEG");
  if (beforeSavings >= 0 && afterSavings < 0)     flags.push("NEWLY-NEG");
  if (Math.abs(delta) > 5)                        flags.push(">$5-CHANGE");

  rows.push({ id: r.id, name: r.name, restaurant: r.restaurantPrice,
    beforeHome: before.total, afterHome: after.total,
    beforeSavings, afterSavings, delta, flags });
}

function fmt(n)     { return (n >= 0 ? "+" : "") + n.toFixed(2); }
function money(n)   { return `$${Math.abs(n).toFixed(2)}`; }
function savCell(n) { return n < 0 ? `**-${money(-n)}**` : `+${money(n)}`; }

console.log("=== SECTION 1: Savings Report ===\n");
console.log("| Recipe | Rest. | Home (before) | Sav (before) | Home (after) | Sav (after) | Δ | Flags |");
console.log("|---|---|---|---|---|---|---|---|");
for (const r of rows) {
  const flagStr = r.flags.length ? r.flags.join(", ") : "—";
  console.log(`| ${r.name} | $${r.restaurant} | $${r.beforeHome.toFixed(2)} | ${savCell(r.beforeSavings)} | $${r.afterHome.toFixed(2)} | ${savCell(r.afterSavings)} | ${fmt(r.delta)} | ${flagStr} |`);
}

console.log("\nNegative before (WAS-NEG):");
rows.filter(r => r.beforeSavings < 0).forEach(r =>
  console.log(`  ${r.name}: before=${r.beforeSavings}, after=${r.afterSavings}`));

console.log("\nStill negative after (STILL-NEG):");
const stillNeg = rows.filter(r => r.afterSavings < 0);
if (stillNeg.length === 0) console.log("  None");
else stillNeg.forEach(r => console.log(`  ${r.name}: ${r.afterSavings}`));

console.log("\nLarge changes (>$5):");
rows.filter(r => r.flags.includes(">$5-CHANGE")).forEach(r =>
  console.log(`  ${r.name}: ${fmt(r.delta)} (before=${r.beforeSavings}, after=${r.afterSavings})`));

// ── SECTION 2: validateBatch smoke test ───────────────────────────────────────

console.log("\n\n=== SECTION 2: validateBatch Smoke Test (all 58 existing recipes) ===\n");

// Pass [] as existingRecipes — auditing the catalog itself, not adding to it.
const smoke = validateBatch(recipeSeed, []);

console.log(`Overall: ${smoke.passed ? "PASS" : "FAIL"}  |  errors: ${smoke.errorCount}  |  warnings: ${smoke.warningCount}\n`);

const failed = smoke.results.filter(r => !r.passed);
const warned = smoke.results.filter(r =>  r.passed && r.warnings.length > 0);
const clean  = smoke.results.filter(r =>  r.passed && r.warnings.length === 0);

console.log(`  Clean (no errors, no warnings): ${clean.length}`);
console.log(`  Warnings only:                  ${warned.length}`);
console.log(`  Errors (FAIL):                  ${failed.length}`);

if (failed.length > 0) {
  console.log("\n── ERRORS ──────────────────────────────────────────────");
  for (const r of failed) {
    console.log(`\n  [FAIL] ${r.name} (${r.id})`);
    r.errors.forEach(e   => console.log(`         ERROR:   ${e}`));
    r.warnings.forEach(w => console.log(`         WARNING: ${w}`));
  }
}

if (warned.length > 0) {
  console.log("\n── WARNINGS (passed, review recommended) ───────────────");
  for (const r of warned) {
    console.log(`\n  [WARN] ${r.name} (${r.id})`);
    r.warnings.forEach(w => console.log(`         ${w}`));
  }
}

console.log("\n── FULL RESULTS TABLE ──────────────────────────────────");
console.log("| Recipe | Pass? | Errors | Warnings |");
console.log("|---|---|---|---|");
for (const r of smoke.results) {
  const status  = r.passed ? (r.warnings.length ? "⚠ WARN" : "✓ OK") : "✗ FAIL";
  const errStr  = r.errors.length   ? r.errors.join("; ")   : "—";
  const warnStr = r.warnings.length ? r.warnings.join("; ") : "—";
  console.log(`| ${r.name} | ${status} | ${errStr} | ${warnStr} |`);
}
