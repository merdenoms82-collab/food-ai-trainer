/** Safe minimum temperatures from the FoodSafety.gov chart. */
export const TEMPERATURE_SOURCE =
  'https://www.foodsafety.gov/food-safety-charts/safe-minimum-internal-temperatures';

export const PASTEURIZED = 'use pasteurized';

const RULES = [
  [
    /^(chicken|chicken wings|whole chicken|chicken drumsticks|turkey|ground turkey|ground chicken)$/,
    'Chicken',
    '165°F',
  ],
  [/^rotisserie chicken$/, 'Cooked chicken, reheated', '165°F'],
  [/^ground (beef|pork)$/, 'Ground meat', '160°F'],
  [/^(sausage|chorizo|bratwurst)$/, 'Sausage', '160°F'],
  [/^(steak|beef (sirloin|stew meat|roast))$/, 'Beef', '145°F, then rest 3 minutes'],
  [/^(pork (chops|shoulder|ribs|tenderloin))$/, 'Pork', '145°F, then rest 3 minutes'],
  [/^(salmon|white fish)$/, 'Fish', '145°F, or flakes easily'],
  [/^shrimp$/, 'Shrimp', 'white and opaque'],
  [/^hot dogs$/, 'Hot dogs', '165°F'],
  [/^ham$/, 'Ham, reheated', '165°F'],
];

/** Published recipes carry their own list. For family recipes it is read off the ingredients. */
export function temperaturesFor(recipe) {
  if (!recipe.family) return recipe.temperatures ?? [];
  const found = new Map();
  for (const { food, label } of recipe.ingredients) {
    for (const [pattern, name, target] of RULES) {
      if (!pattern.test(food)) continue;
      if (/cooked/i.test(label) && name === 'Chicken')
        found.set('Cooked chicken, reheated', target);
      else if (food === 'pork shoulder' && /roast/i.test(label)) {
        found.set('Cooked pork, reheated', '165°F');
      } else found.set(/lamb/i.test(label) ? 'Ground meat' : name, target);
    }
    if (food === 'eggs' && /boiled/i.test(label)) found.set('Eggs', 'firm yolk and white');
  }
  return [...found].map(([item, target]) => ({ item, target }));
}
