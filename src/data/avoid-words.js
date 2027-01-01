/**
 * What people type when they leave something out, and the allergens it stands for. Anything
 * not listed is looked up in the recipes word for word.
 *
 * These lean on the side of leaving out too much: someone who types "almonds" is taken to
 * avoid all tree nuts.
 *
 * @type {{ pattern: RegExp, excludes: import('../types.js').Allergen[], word?: string }[]}
 */
export const avoidWords = [
  { pattern: /\bpeanuts?\b|\bground ?nuts?\b/, excludes: ['peanuts'] },
  {
    pattern:
      /\btree ?nuts?\b|\b(almond|walnut|pecan|cashew|pistachio|hazelnut|macadamia)s?\b|\b(pine|brazil) ?nuts?\b/,
    excludes: ['nuts'],
  },
  { pattern: /(?<!\b(tree|ground|pine|brazil) )\bnuts?\b/, excludes: ['peanuts', 'nuts'] },
  {
    pattern:
      /\b(dairy|lactose|casein|whey|milk protein)\b|(?<!\b(coconut|oat|rice|soy|almond|cashew|hemp) )\b(milk|cheeses?)\b/,
    excludes: ['milk'],
  },
  { pattern: /\beggs?\b/, excludes: ['eggs'] },
  {
    pattern: /\b(wheat|gluten|co?eliacs?|barley|rye|semolina|spelt)\b/,
    excludes: ['wheat'],
  },
  { pattern: /\b(soy|soya|soy ?beans?|edamame)\b/, excludes: ['soy'] },
  { pattern: /\b(sesame|tahini)\b/, excludes: ['sesame'] },
  { pattern: /\bsea ?food\b/, excludes: ['fish', 'shellfish'] },
  { pattern: /(?<!\bshell )\bfish\b|\banchov(y|ies)\b/, excludes: ['fish'] },
  {
    pattern:
      /\bshell ?fish\b|\b(crustacean|mollus[ck]|shrimp|prawn|crab|lobster|clam|mussel|scallop|crayfish|crawfish)s?\b|\boysters?\b(?! mushroom)/,
    excludes: ['shellfish'],
  },
  // Lamb has no button of its own, so it is looked up by name.
  { pattern: /\bred meat\b/, excludes: ['beef', 'pork'], word: 'lamb' },
  { pattern: /^meats?$/, excludes: ['meat'] },
  { pattern: /^pork$/, excludes: ['pork'] },
  { pattern: /^beef$/, excludes: ['beef'] },
];

/** Words around the food, as in "allergic to eggs", "no mushrooms" or "gluten-free". */
export const avoidFillers =
  /\b(no|not|any|all|without|avoid|allerg(y|ies|ic|en|ens)|intoleran(t|ce)|sensitiv(e|ity)|free|products?|to|the|a|an|i|im|is|am|are|we|my|have|has)\b/g;
