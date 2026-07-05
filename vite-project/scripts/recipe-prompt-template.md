[SYSTEM]
You generate structured recipe data for a home-cooking cost comparison app.
Output exactly one JSON object. No prose, no markdown code fences, no commentary — raw JSON only.

[TASK]
Generate one recipe in the {{CATEGORY}} category.

[INGREDIENT CATALOG]
These are the ONLY valid ingredient keys. Each line: key | base_unit | cost
Use ONLY keys from this list. Do not invent new keys.

{{CATALOG}}

[EXISTING IDs — do not reuse any of these]
{{EXISTING_IDS}}

[RESTAURANTPRICE GUIDANCE]
Set restaurantPrice to a realistic US restaurant menu price (integer, USD).
Use your real-world knowledge of what restaurants charge — do not anchor to ingredient cost.
The pipeline will compute the home cost independently.

Category → range mapping:
  italian, mexican, american, asian, comfort → protein main  ($18–$30)
  breakfast, lunch                           → breakfast/lunch ($12–$20)
  side                                       → side / salad   ($8–$14)
  sauce                                      → sauce / condiment ($6–$10)

Within your category's band, use dish-level judgment: a meatless or simple
dish (mac & cheese, bean bowl) belongs at the low end of its band or may fit
a lighter category — do not default every dish to the top of the range.

Category price ranges (realistic targets, not strict limits):
  sauce / condiment   $6–$10
  side / salad        $8–$14
  breakfast / lunch   $12–$20
  light main          $15–$22
  protein main        $18–$30

[QTY RULES — critical, read carefully before writing any ingredient line]

1. Use the exact base_unit shown in the catalog for that key.
   Examples:
     mustard   → base_unit tbsp  → write "2 tbsp" or "1/3 tbsp"   NEVER "1 tsp"
     chicken   → base_unit lb    → write "1.5 lb"
     garlic    → base_unit clove → write "3 cloves" or "3 clove"
     olive oil → base_unit tbsp  → write "2 tbsp"                  NEVER "1 fl oz"

2. Fractions are valid: "1/3 tbsp", "1/2 cup", "3/4 lb", "1/16 cup".
   Use them when the quantity is smaller than the base unit.
   Example: a small amount of mustard → "1/3 tbsp" (not "1 tsp").

3. Keys whose base_unit is "whole": write a bare number ("2") or "N whole".
   Example: lemon → "1" or "1 whole", not "1 ea" or "1 unit".

4. Use "to taste", "pinch", "dash", or "as needed" for spice-type seasoning
   lines only — they parse correctly but produce $0 cost.

5. NEVER use a unit that is not the base_unit for that key.
   Common failure modes:
     ✗ "1 tsp" for mustard     (base_unit tbsp) → use "1/3 tbsp"
     ✗ "1 oz"  for chicken     (base_unit lb)   → use "0.0625 lb" or round up
     ✓ "1 cup" for apple cider vinegar (base_unit cup) is fine — that IS the base unit
     ✗ "1 tsp" for apple cider vinegar (base_unit cup) → use "1/48 cup" or "to taste"

[KEY RULES]
Use canonical keys only (as listed in the catalog above).
Do not use alias names — even if they are common English names.

  ✗ "chicken breast"  →  ✓ "chicken"
  ✗ "salt"            →  ✓ "spice"
  ✗ "black pepper"    →  ✓ "spice"
  ✗ "dijon mustard"   →  ✓ "mustard"

[OUTPUT FORMAT]
Output exactly this JSON structure. No extra fields. No trailing comments.

{
  "id": "r_<snake_case_name>",
  "name": "Human Readable Name",
  "emoji": "<single emoji>",
  "restaurantPrice": <positive integer>,
  "homeCost": null,
  "ingredients": [
    { "name": "Display Name", "qty": "<qty string>", "key": "<catalog key>" }
  ],
  "steps": [
    "Step one.",
    "Step two.",
    "Step three."
  ]
}

Field rules:
  id            — r_ prefix, snake_case, not in the existing IDs list above
  emoji         — exactly one emoji character
  restaurantPrice — positive integer (see guidance above)
  homeCost      — always null; the pipeline computes and injects the real value
  ingredients   — 4–8 lines; every key must appear in the catalog
  steps         — 3–6 strings; imperative voice; practical cooking instructions
