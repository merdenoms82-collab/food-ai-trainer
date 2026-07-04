/**
 * Savings proration verification + batch validation gate.
 * Run: node scripts/verify-savings.mjs
 *
 * Section 1 — Report: before (whole-package) vs after (per-unit, staples $0)
 *   for every recipe in the live catalog.
 * Section 2 — validateBatch(): structured pass/fail for a recipe batch.
 *   Used as a CI/generation gate. Smoke-tested against the full catalog below.
 */

import { ingredientMaster, PANTRY_STAPLE_IDS, INGREDIENT_KEY_ALIASES }
  from "../src/engine/ingredientMaster.js";
import { recipeSeed } from "../src/data/recipeSeed.js";

// ── Parsing helpers ────────────────────────────────────────────────────────────

const NON_QUANTITATIVE = new Set(["to taste", "pinch", "dash", "as needed"]);

function normalizeKey(v) { return String(v ?? "").trim().toLowerCase(); }

function singularize(u) {
  const n = normalizeKey(u);
  if (!n) return "";
  if (n === "cloves") return "clove";
  if (n === "heads") return "head";
  if (n === "whole") return "whole";
  if (n.endsWith("s")) return n.slice(0, -1);
  return n;
}

function normalizeFraction(s) {
  return s.replace(/^(\d+)\/(\d+)/, (_, n, d) => {
    const denom = parseInt(d, 10);
    return denom === 0 ? _ : String(parseInt(n, 10) / denom);
  });
}

function mapKey(rawKey) {
  return INGREDIENT_KEY_ALIASES[rawKey] ?? rawKey;
}

// Returns { accepted, ingredient_id, qty } or { accepted: false, reason }
function parseIngredient(line) {
  const sourceKey = normalizeKey(line.key ?? line.name ?? "");
  const iid = mapKey(sourceKey);
  if (!iid) return { accepted: false, reason: "no key" };
  const master = ingredientMaster[iid];
  if (!master) return { accepted: false, reason: `no master for "${iid}"` };

  const rawQty = normalizeKey(line.qty ?? "");
  if (!rawQty || NON_QUANTITATIVE.has(rawQty)) return { accepted: false, reason: "non-quantitative" };

  const baseUnit = singularize(master.base_unit);
  const qtyStr = normalizeFraction(rawQty);

  const unitMatch = qtyStr.match(/^(\d+(?:\.\d+)?)\s+([a-zA-Z]+)$/);
  if (unitMatch) {
    const qty = parseFloat(unitMatch[1]);
    const unit = singularize(unitMatch[2]);
    if (!isFinite(qty) || qty <= 0) return { accepted: false, reason: "bad qty" };
    if (unit !== baseUnit) return { accepted: false, reason: `unit mismatch: ${unit} vs ${baseUnit}` };
    return { accepted: true, ingredient_id: iid, qty };
  }

  const bareMatch = qtyStr.match(/^(\d+(?:\.\d+)?)$/);
  if (bareMatch && baseUnit === "whole") {
    const qty = parseFloat(bareMatch[1]);
    if (!isFinite(qty) || qty <= 0) return { accepted: false, reason: "bad qty" };
    return { accepted: true, ingredient_id: iid, qty };
  }

  return { accepted: false, reason: `unparseable: "${rawQty}" for base_unit=${master.base_unit}` };
}

function roundMoney(n) { return Math.round((n + Number.EPSILON) * 100) / 100; }

// Before: whole-package, no staple exemption
function computeBefore(ingredients) {
  let total = 0;
  const details = [];
  for (const line of ingredients) {
    const p = parseIngredient(line);
    if (!p.accepted) { details.push({ key: line.key, reason: p.reason, cost: 0 }); continue; }
    const m = ingredientMaster[p.ingredient_id];
    const pkgs = Math.ceil(p.qty / m.package_size);
    const cost = roundMoney(pkgs * m.package_price);
    total += cost;
    details.push({ key: line.key, iid: p.ingredient_id, qty: p.qty, pkgs, cost });
  }
  return { total: roundMoney(total), details };
}

// After: per-unit proration, staples $0
function computeAfter(ingredients) {
  let total = 0;
  const details = [];
  for (const line of ingredients) {
    const p = parseIngredient(line);
    if (!p.accepted) { details.push({ key: line.key, reason: p.reason, cost: 0 }); continue; }
    if (PANTRY_STAPLE_IDS.has(p.ingredient_id)) {
      details.push({ key: line.key, iid: p.ingredient_id, cost: 0, note: "staple" });
      continue;
    }
    const m = ingredientMaster[p.ingredient_id];
    const cost = roundMoney(p.qty * (m.package_price / m.package_size));
    total += cost;
    details.push({ key: line.key, iid: p.ingredient_id, qty: p.qty, cost });
  }
  return { total: roundMoney(total), details };
}

// ── Map recipeSeed → report format ────────────────────────────────────────────
// recipeSeed uses `ingredients`; the report loop uses `ingredientLines`.
// Both field shapes are identical ({ key, qty, name? }) — this is just a rename.
const recipes = recipeSeed.map(r => ({
  id: r.id,
  name: r.name,
  restaurantPrice: r.restaurantPrice,
  ingredientLines: r.ingredients ?? [],
}));

// ── SECTION 1: Before/after savings report ────────────────────────────────────

const rows = [];

for (const r of recipes) {
  const before = computeBefore(r.ingredientLines);
  const after  = computeAfter(r.ingredientLines);
  const beforeSavings = roundMoney(r.restaurantPrice - before.total);
  const afterSavings  = roundMoney(r.restaurantPrice - after.total);
  const delta = roundMoney(afterSavings - beforeSavings);

  const flags = [];
  if (beforeSavings < 0) flags.push("WAS-NEG");
  if (afterSavings  < 0) flags.push("STILL-NEG");
  if (beforeSavings >= 0 && afterSavings < 0) flags.push("NEWLY-NEG");
  if (Math.abs(delta) > 5) flags.push(">$5-CHANGE");

  rows.push({ id: r.id, name: r.name, restaurant: r.restaurantPrice,
    beforeHome: before.total, afterHome: after.total,
    beforeSavings, afterSavings, delta, flags });
}

function fmt(n) { return (n >= 0 ? "+" : "") + n.toFixed(2); }
function money(n) { return `$${Math.abs(n).toFixed(2)}`; }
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

// ── SECTION 2: validateBatch ──────────────────────────────────────────────────

const SAVINGS_MIN = 2;
const SAVINGS_MAX = 25;
const REQUIRED_FIELDS = ["id", "name", "emoji", "restaurantPrice", "ingredients", "steps"];

/**
 * Validates a batch of recipe objects.
 *
 * @param {object[]} batch        - Recipes to validate (recipeSeed shape).
 * @param {object[]} existingRecipes - Already-registered recipes to check id collisions against.
 * @returns {{ passed, errorCount, warningCount, results[] }}
 */
export function validateBatch(batch, existingRecipes = []) {
  const existingIdSet = new Set(existingRecipes.map(r => r.id).filter(Boolean));
  const seenInBatch   = new Set();
  const results       = [];

  for (const recipe of batch) {
    const errors   = [];
    const warnings = [];

    // 1. Required fields present and non-empty
    for (const field of REQUIRED_FIELDS) {
      const v = recipe[field];
      if (v == null || v === "") {
        errors.push(`Missing required field: "${field}"`);
      }
    }

    // 2. restaurantPrice is a positive integer
    const rp = recipe.restaurantPrice;
    if (rp != null && rp !== "") {
      if (!Number.isInteger(rp) || rp <= 0) {
        errors.push(`restaurantPrice must be an integer > 0, got: ${JSON.stringify(rp)}`);
      }
    }

    // 3. steps is a non-empty array
    const steps = recipe.steps;
    if (steps != null && steps !== "") {
      if (!Array.isArray(steps)) {
        errors.push(`steps must be an array`);
      } else if (steps.length === 0) {
        errors.push(`steps array is empty`);
      }
    }

    // 4. No duplicate id within this batch
    const id = recipe.id;
    if (id) {
      if (seenInBatch.has(id)) {
        errors.push(`Duplicate id within batch: "${id}"`);
      } else {
        seenInBatch.add(id);
        // 5. No id collision with existing catalog
        if (existingIdSet.has(id)) {
          errors.push(`id collides with an existing registered recipe: "${id}"`);
        }
      }
    }

    // 6 & 7. Per-ingredient checks
    const ingredients = Array.isArray(recipe.ingredients) ? recipe.ingredients : [];
    for (const line of ingredients) {
      const rawKey = normalizeKey(line.key ?? "");
      if (!rawKey) continue;

      // 6. Key must resolve in master (hard fail — silent $0 bug)
      const resolvedKey = mapKey(rawKey);
      if (!ingredientMaster[resolvedKey]) {
        errors.push(`Unknown ingredient key: "${line.key}"${resolvedKey !== rawKey ? ` (alias → "${resolvedKey}")` : ""}`);
        continue;
      }

      // 7. Qty parseable and unit matches (warning — recipe can still function)
      const parsed = parseIngredient(line);
      if (!parsed.accepted && parsed.reason
          && !parsed.reason.startsWith("non-quantitative")
          && !parsed.reason.startsWith("no master")) {
        warnings.push(`"${line.key}" qty "${line.qty}": ${parsed.reason}`);
      }
    }

    // 8. Savings range check
    if (Number.isInteger(rp) && rp > 0 && ingredients.length > 0) {
      const homeCost = computeAfter(ingredients).total;
      const savings  = roundMoney(rp - homeCost);
      if (savings < SAVINGS_MIN) {
        warnings.push(`Low savings $${savings.toFixed(2)} (rest=$${rp}, home=$${homeCost.toFixed(2)}) — verify restaurantPrice`);
      } else if (savings > SAVINGS_MAX) {
        warnings.push(`High savings $${savings.toFixed(2)} (rest=$${rp}, home=$${homeCost.toFixed(2)}) — verify restaurantPrice`);
      }
    }

    results.push({
      id:   recipe.id   ?? "(no id)",
      name: recipe.name ?? "(no name)",
      passed: errors.length === 0,
      errors,
      warnings,
    });
  }

  const errorCount   = results.reduce((s, r) => s + r.errors.length,   0);
  const warningCount = results.reduce((s, r) => s + r.warnings.length, 0);

  return { passed: errorCount === 0, errorCount, warningCount, results };
}

// ── SECTION 2: Smoke test against the full existing catalog ───────────────────

console.log("\n\n=== SECTION 2: validateBatch Smoke Test (all 57 existing recipes) ===\n");

// Pass [] as existingRecipes — we're auditing the catalog itself, not adding to it.
const smoke = validateBatch(recipeSeed, []);

console.log(`Overall: ${smoke.passed ? "PASS" : "FAIL"}  |  errors: ${smoke.errorCount}  |  warnings: ${smoke.warningCount}\n`);

const failed   = smoke.results.filter(r => !r.passed);
const warned   = smoke.results.filter(r => r.passed && r.warnings.length > 0);
const clean    = smoke.results.filter(r => r.passed && r.warnings.length === 0);

console.log(`  Clean (no errors, no warnings): ${clean.length}`);
console.log(`  Warnings only:                  ${warned.length}`);
console.log(`  Errors (FAIL):                  ${failed.length}`);

if (failed.length > 0) {
  console.log("\n── ERRORS ──────────────────────────────────────────────");
  for (const r of failed) {
    console.log(`\n  [FAIL] ${r.name} (${r.id})`);
    r.errors.forEach(e => console.log(`         ERROR:   ${e}`));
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
  const status   = r.passed ? (r.warnings.length ? "⚠ WARN" : "✓ OK") : "✗ FAIL";
  const errStr   = r.errors.length   ? r.errors.join("; ")   : "—";
  const warnStr  = r.warnings.length ? r.warnings.join("; ") : "—";
  console.log(`| ${r.name} | ${status} | ${errStr} | ${warnStr} |`);
}
