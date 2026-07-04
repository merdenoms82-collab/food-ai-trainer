// src/engine/recipeValidator.js
// Pure validation and cost-computation logic shared by verify-savings.mjs
// and the generation pipeline. No side effects on import.

import { ingredientMaster, PANTRY_STAPLE_IDS, INGREDIENT_KEY_ALIASES }
  from "./ingredientMaster.js";

// ── Parsing helpers ────────────────────────────────────────────────────────────

const NON_QUANTITATIVE = new Set(["to taste", "pinch", "dash", "as needed"]);

export function normalizeKey(v) { return String(v ?? "").trim().toLowerCase(); }

export function singularize(u) {
  const n = normalizeKey(u);
  if (!n) return "";
  if (n === "cloves") return "clove";
  if (n === "heads")  return "head";
  if (n === "whole")  return "whole";
  if (n.endsWith("s")) return n.slice(0, -1);
  return n;
}

export function normalizeFraction(s) {
  return s.replace(/^(\d+)\/(\d+)/, (_, n, d) => {
    const denom = parseInt(d, 10);
    return denom === 0 ? _ : String(parseInt(n, 10) / denom);
  });
}

export function mapKey(rawKey) {
  return INGREDIENT_KEY_ALIASES[rawKey] ?? rawKey;
}

// Returns { accepted, ingredient_id, qty } or { accepted: false, reason }
export function parseIngredient(line) {
  const sourceKey = normalizeKey(line.key ?? line.name ?? "");
  const iid = mapKey(sourceKey);
  if (!iid) return { accepted: false, reason: "no key" };
  const master = ingredientMaster[iid];
  if (!master) return { accepted: false, reason: `no master for "${iid}"` };

  const rawQty = normalizeKey(line.qty ?? "");
  if (!rawQty || NON_QUANTITATIVE.has(rawQty)) return { accepted: false, reason: "non-quantitative" };

  const baseUnit = singularize(master.base_unit);
  const qtyStr   = normalizeFraction(rawQty);

  const unitMatch = qtyStr.match(/^(\d+(?:\.\d+)?)\s+([a-zA-Z]+)$/);
  if (unitMatch) {
    const qty  = parseFloat(unitMatch[1]);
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

export function roundMoney(n) { return Math.round((n + Number.EPSILON) * 100) / 100; }

// ── Cost computation ───────────────────────────────────────────────────────────

// Whole-package cost, no staple exemption.
export function computeBefore(ingredients) {
  let total = 0;
  const details = [];
  for (const line of ingredients) {
    const p = parseIngredient(line);
    if (!p.accepted) { details.push({ key: line.key, reason: p.reason, cost: 0 }); continue; }
    const m    = ingredientMaster[p.ingredient_id];
    const pkgs = Math.ceil(p.qty / m.package_size);
    const cost = roundMoney(pkgs * m.package_price);
    total += cost;
    details.push({ key: line.key, iid: p.ingredient_id, qty: p.qty, pkgs, cost });
  }
  return { total: roundMoney(total), details };
}

// Per-unit proration, staples $0.
export function computeAfter(ingredients) {
  let total = 0;
  const details = [];
  for (const line of ingredients) {
    const p = parseIngredient(line);
    if (!p.accepted) { details.push({ key: line.key, reason: p.reason, cost: 0 }); continue; }
    if (PANTRY_STAPLE_IDS.has(p.ingredient_id)) {
      details.push({ key: line.key, iid: p.ingredient_id, cost: 0, note: "staple" });
      continue;
    }
    const m    = ingredientMaster[p.ingredient_id];
    const cost = roundMoney(p.qty * (m.package_price / m.package_size));
    total += cost;
    details.push({ key: line.key, iid: p.ingredient_id, qty: p.qty, cost });
  }
  return { total: roundMoney(total), details };
}

// ── Batch validation ───────────────────────────────────────────────────────────

const SAVINGS_MIN = 2;
const SAVINGS_MAX = 25;
const REQUIRED_FIELDS = ["id", "name", "emoji", "restaurantPrice", "ingredients", "steps"];

/**
 * Validates a batch of recipe objects.
 *
 * @param {object[]} batch           - Recipes to validate (recipeSeed shape).
 * @param {object[]} existingRecipes - Already-registered recipes to check id collisions.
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
      if (v == null || v === "") errors.push(`Missing required field: "${field}"`);
    }

    // 2. restaurantPrice is a positive integer
    const rp = recipe.restaurantPrice;
    if (rp != null && rp !== "") {
      if (!Number.isInteger(rp) || rp <= 0)
        errors.push(`restaurantPrice must be an integer > 0, got: ${JSON.stringify(rp)}`);
    }

    // 3. steps is a non-empty array
    const steps = recipe.steps;
    if (steps != null && steps !== "") {
      if (!Array.isArray(steps))     errors.push(`steps must be an array`);
      else if (steps.length === 0)   errors.push(`steps array is empty`);
    }

    // 4. No duplicate id within this batch
    const id = recipe.id;
    if (id) {
      if (seenInBatch.has(id)) {
        errors.push(`Duplicate id within batch: "${id}"`);
      } else {
        seenInBatch.add(id);
        // 5. No id collision with existing catalog
        if (existingIdSet.has(id))
          errors.push(`id collides with an existing registered recipe: "${id}"`);
      }
    }

    // 6 & 7. Per-ingredient checks
    const ingredients = Array.isArray(recipe.ingredients) ? recipe.ingredients : [];
    for (const line of ingredients) {
      const rawKey = normalizeKey(line.key ?? "");
      if (!rawKey) continue;

      // 6. Key must resolve in master (hard error — silent $0 otherwise)
      const resolvedKey = mapKey(rawKey);
      if (!ingredientMaster[resolvedKey]) {
        errors.push(`Unknown ingredient key: "${line.key}"${resolvedKey !== rawKey ? ` (alias → "${resolvedKey}")` : ""}`);
        continue;
      }

      // 7. Qty parseable and unit matches (warning only)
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
      if (savings < SAVINGS_MIN)
        warnings.push(`Low savings $${savings.toFixed(2)} (rest=$${rp}, home=$${homeCost.toFixed(2)}) — verify restaurantPrice`);
      else if (savings > SAVINGS_MAX)
        warnings.push(`High savings $${savings.toFixed(2)} (rest=$${rp}, home=$${homeCost.toFixed(2)}) — verify restaurantPrice`);
    }

    results.push({
      id:     recipe.id   ?? "(no id)",
      name:   recipe.name ?? "(no name)",
      passed: errors.length === 0,
      errors,
      warnings,
    });
  }

  const errorCount   = results.reduce((s, r) => s + r.errors.length,   0);
  const warningCount = results.reduce((s, r) => s + r.warnings.length, 0);

  return { passed: errorCount === 0, errorCount, warningCount, results };
}
