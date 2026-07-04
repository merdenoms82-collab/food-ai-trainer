/**
 * Recipe generation pipeline.
 * Run: node scripts/generate-recipes.mjs --category american --count 2 --batch 001
 *
 * callLLM() is STUBBED. Replace its body with a real Anthropic SDK call when ready.
 * Generated recipes are staged to src/data/recipes/generated/batch-{NNN}.js for
 * human review. Category-file promotion is a separate manual step.
 */

import { ingredientMaster, PANTRY_STAPLE_IDS } from "../src/engine/ingredientMaster.js";
import { recipeSeed }                           from "../src/data/recipeSeed.js";
import { validateBatch, computeAfter, singularize, roundMoney }
  from "../src/engine/recipeValidator.js";
import { writeFileSync, mkdirSync, readFileSync } from "fs";
import { resolve, dirname, join }                 from "path";
import { fileURLToPath }                          from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT      = resolve(__dirname, "..");

// ── CLI args ───────────────────────────────────────────────────────────────────

function parseArgs() {
  const args = process.argv.slice(2);
  const get  = (flag, fallback) => {
    const i = args.indexOf(flag);
    return i !== -1 && args[i + 1] != null ? args[i + 1] : fallback;
  };
  return {
    category: get("--category", "american"),
    count:    Math.max(1, parseInt(get("--count", "1"), 10)),
    batch:    get("--batch", "001"),
  };
}

// ── Unit map ───────────────────────────────────────────────────────────────────

function buildUnitMap() {
  const map = {};
  for (const [key, entry] of Object.entries(ingredientMaster)) {
    map[key] = singularize(entry.base_unit);
  }
  return map;
}

// ── Prompt builder ─────────────────────────────────────────────────────────────

function buildPrompt(category, existingIds) {
  const templatePath = join(__dirname, "recipe-prompt-template.md");
  const template     = readFileSync(templatePath, "utf8");

  // Ingredient catalog: key | base_unit | per-unit cost (staples labelled $0)
  const catalogRows = Object.entries(ingredientMaster).map(([key, entry]) => {
    const isStaple  = PANTRY_STAPLE_IDS.has(key);
    const unitLabel = singularize(entry.base_unit);
    const perUnit   = roundMoney(entry.package_price / entry.package_size);
    const cost      = isStaple ? "staple $0" : `$${perUnit.toFixed(3)}/${unitLabel}`;
    return `${key} | ${unitLabel} | ${cost}`;
  }).join("\n");

  const idList = existingIds.length <= 20
    ? existingIds.join(", ")
    : existingIds.slice(0, 20).join(", ") + ` … (${existingIds.length} total)`;

  // Use a replacer function so $ in catalog rows is not misinterpreted.
  return template
    .replace("{{CATEGORY}}",    () => category)
    .replace("{{CATALOG}}",     () => catalogRows)
    .replace("{{EXISTING_IDS}}", () => idList);
}

// ── LLM call (STUBBED) ─────────────────────────────────────────────────────────
// Replace this function body with a real Anthropic SDK call, e.g.:
//   import Anthropic from "@anthropic-ai/sdk";
//   const client = new Anthropic();
//   const msg = await client.messages.create({ model: "claude-opus-4-8", ... });
//   return msg.content[0].text;

let _stubIndex = 0;

const STUB_VALID = JSON.stringify({
  id:              "r_classic_grilled_chicken",
  name:            "Classic Grilled Chicken",
  emoji:           "🍗",
  restaurantPrice: 22,
  homeCost:        null,
  ingredients: [
    { name: "Chicken",      qty: "2 lb",       key: "chicken"   },
    { name: "Olive Oil",    qty: "2 tbsp",     key: "olive oil" },
    { name: "Garlic",       qty: "3 cloves",   key: "garlic"    },
    { name: "Lemon",        qty: "1 whole",    key: "lemon"     },
    { name: "Salt",         qty: "to taste",   key: "spice"     },
    { name: "Black Pepper", qty: "to taste",   key: "spice"     },
  ],
  steps: [
    "Marinate chicken in olive oil, garlic, and lemon juice for 30 minutes.",
    "Preheat grill to medium-high heat.",
    "Grill chicken 6–7 minutes per side until cooked through.",
    "Rest for 5 minutes before serving.",
  ],
});

// Deliberately invalid: "ancient grain" is not in ingredientMaster.
const STUB_INVALID = JSON.stringify({
  id:              "r_mystery_bowl",
  name:            "Mystery Bowl",
  emoji:           "🥣",
  restaurantPrice: 15,
  homeCost:        null,
  ingredients: [
    { name: "Chicken",      qty: "1 lb",   key: "chicken"      },
    { name: "Ancient Grain", qty: "1 cup", key: "ancient grain" },
  ],
  steps: [
    "Cook the chicken.",
    "Serve over ancient grain.",
  ],
});

async function callLLM(_prompt) {
  // Alternates valid / invalid so the smoke test exercises both filing and rejection.
  return _stubIndex++ % 2 === 0 ? STUB_VALID : STUB_INVALID;
}

// ── Response parsing ───────────────────────────────────────────────────────────

function parseResponse(raw) {
  try {
    // Strip markdown code fences in case the LLM wraps output in ```json ... ```.
    const cleaned = raw
      .replace(/^```(?:json)?\s*/m, "")
      .replace(/\s*```\s*$/m, "")
      .trim();
    return JSON.parse(cleaned);
  } catch {
    return null;
  }
}

// ── Sanity check ───────────────────────────────────────────────────────────────
// Flags recipes where restaurantPrice is outside [homeCost × 1.5, homeCost × 2.5].
// Flagged-not-blocked: the recipe still files, with a REVIEW comment.
//
// NOTE: This band over-flags staple-heavy recipes (sauces, dressings) whose
// homeCost rounds near $0, collapsing the band to an unrealistically tight range.
// The current multipliers (1.5–2.5) may need category-aware tuning after observing
// real flag rates across sauce vs. main batches.

function sanityCheck(restaurantPrice, homeCost) {
  if (typeof restaurantPrice !== "number") return { flagged: false };
  if (homeCost <= 0) {
    return { flagged: true, reason: "homeCost ≈ $0 — band undefined; verify manually" };
  }
  const low     = roundMoney(homeCost * 1.5);
  const high    = roundMoney(homeCost * 2.5);
  const flagged = restaurantPrice < low || restaurantPrice > high;
  return {
    flagged,
    band:   [low, high],
    reason: flagged ? `$${restaurantPrice} outside sanity band [$${low}–$${high}]` : null,
  };
}

// ── Batch file writer ──────────────────────────────────────────────────────────

function serializeRecipe(recipe, reviewComment) {
  const lines = [];
  if (reviewComment) lines.push(`  // REVIEW: ${reviewComment}`);
  lines.push(`  {`);
  lines.push(`    id: ${JSON.stringify(recipe.id)},`);
  lines.push(`    name: ${JSON.stringify(recipe.name)},`);
  lines.push(`    image: null,`);
  lines.push(`    emoji: ${JSON.stringify(recipe.emoji)},`);
  lines.push(`    restaurantPrice: ${recipe.restaurantPrice},`);
  lines.push(`    homeCost: ${recipe.homeCost},`);
  lines.push(`    ingredients: [`);
  for (const ing of (recipe.ingredients ?? [])) {
    lines.push(`      { name: ${JSON.stringify(ing.name)}, qty: ${JSON.stringify(ing.qty)}, key: ${JSON.stringify(ing.key)} },`);
  }
  lines.push(`    ],`);
  lines.push(`    steps: [`);
  for (const step of (recipe.steps ?? [])) {
    lines.push(`      ${JSON.stringify(step)},`);
  }
  lines.push(`    ],`);
  lines.push(`  },`);
  return lines.join("\n");
}

function writeBatch(staged, batchId) {
  const dir  = join(ROOT, "src", "data", "recipes", "generated");
  mkdirSync(dir, { recursive: true });
  const path = join(dir, `batch-${batchId}.js`);

  const exportName    = `generatedBatch${batchId}`;
  const recipeBlocks  = staged
    .map(({ recipe, sanity }) =>
      serializeRecipe(recipe, sanity.flagged ? sanity.reason : null))
    .join("\n");

  writeFileSync(path, `export const ${exportName} = [\n${recipeBlocks}\n];\n`, "utf8");
  return path;
}

// ── Report ─────────────────────────────────────────────────────────────────────

function printReport(collected, batchPath) {
  console.log("\n── Per-recipe results ──────────────────────────────────────────");

  for (const entry of collected) {
    if (entry.parseError) {
      console.log(`\n  [PARSE-FAIL] ${entry.parseError}`);
      continue;
    }
    const { recipe, result, sanity } = entry;
    const detail = result.results[0];   // validateBatch wraps per-recipe data in results[]
    const status = result.passed
      ? (result.warningCount > 0 ? "⚠ WARN" : "✓ OK")
      : "✗ FAIL";
    const flag = (result.passed && sanity?.flagged)
      ? `  ⚑ SANITY: ${sanity.reason}`
      : "";

    console.log(`\n  ${status}  ${recipe.name ?? "(no name)"} (${recipe.id ?? "?"})`);
    detail.errors.forEach(e   => console.log(`          ERROR:   ${e}`));
    detail.warnings.forEach(w => console.log(`          WARN:    ${w}`));
    console.log(`          homeCost=$${(recipe.homeCost ?? 0).toFixed(2)}  restaurantPrice=$${recipe.restaurantPrice}${flag}`);
  }

  const passed   = collected.filter(c => !c.parseError && c.result?.passed);
  const rejected = collected.filter(c =>  c.parseError || (c.result && !c.result.passed));
  const flagged  = passed.filter(c => c.sanity?.flagged);

  console.log("\n── Summary ─────────────────────────────────────────────────────");
  console.log(`  Total:    ${collected.length}`);
  console.log(`  Passed:   ${passed.length}`);
  console.log(`  Flagged:  ${flagged.length} (of passed — written with REVIEW comment)`);
  console.log(`  Rejected: ${rejected.length}`);
  if (batchPath) console.log(`  Batch:    ${batchPath}`);
}

// ── Main ───────────────────────────────────────────────────────────────────────

async function main() {
  const { category, count, batch } = parseArgs();

  console.log(`\nGenerating ${count} recipe(s) | category: ${category} | batch: ${batch}`);
  console.log(`[STUB MODE — callLLM() is hardcoded; wire real SDK before first real batch]\n`);

  const existingRecipes = recipeSeed;
  const staged          = [];   // { recipe, sanity } — passed recipes only
  const stagedRecipes   = [];   // full objects for intra-batch collision check
  const seenIds         = new Set(recipeSeed.map(r => r.id));
  const collected       = [];

  for (let i = 0; i < count; i++) {
    console.log(`  [${i + 1}/${count}] Generating...`);

    const prompt = buildPrompt(category, [...seenIds]);
    const raw    = await callLLM(prompt);
    const recipe = parseResponse(raw);

    if (!recipe) {
      collected.push({ parseError: `Recipe ${i + 1}: failed to parse LLM response` });
      continue;
    }

    // Compute homeCost from master; inject before validateBatch (savings check uses it).
    recipe.homeCost = roundMoney(computeAfter(recipe.ingredients ?? []).total);

    const sanity = sanityCheck(recipe.restaurantPrice, recipe.homeCost);
    const result = validateBatch([recipe], [...existingRecipes, ...stagedRecipes]);

    collected.push({ recipe, result, sanity });

    if (result.passed) {
      staged.push({ recipe, sanity });
      stagedRecipes.push(recipe);
      if (recipe.id) seenIds.add(recipe.id);
    }
  }

  const batchPath = staged.length > 0 ? writeBatch(staged, batch) : null;
  if (staged.length === 0) console.log("\n  No recipes passed — batch file not written.");

  printReport(collected, batchPath);
}

main().catch(err => { console.error(err); process.exit(1); });
