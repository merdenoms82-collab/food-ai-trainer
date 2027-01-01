/**
 * Swaps the assistant can suggest. `contains` lists allergens, so a swap is never offered
 * to a household that avoids one.
 *
 * @type {Record<string, { text: string, contains: string[] }[]>}
 */
export const substitutions = {
  'heavy cream': [
    {
      text: 'Full-fat coconut milk, same amount. It adds a little coconut taste.',
      contains: [],
    },
    {
      text: 'For sauces and soups, 3/4 cup milk plus 1/4 cup melted butter for each cup. It will not whip.',
      contains: ['milk'],
    },
  ],
  buttermilk: [
    {
      text: '1 tablespoon lemon juice or vinegar, then milk up to 1 cup. Let it stand 5 minutes.',
      contains: ['milk'],
    },
    {
      text: 'The same with unsweetened soy milk.',
      contains: ['soy'],
    },
  ],
  milk: [
    {
      text: 'Half evaporated milk and half water.',
      contains: ['milk'],
    },
    {
      text: 'Unsweetened soy milk, same amount.',
      contains: ['soy'],
    },
    {
      text: 'Unsweetened oat milk, same amount.',
      contains: ['wheat'],
    },
  ],
  'sour cream': [
    {
      text: 'Plain Greek yogurt, same amount. In hot dishes, stir it in off the heat so it does not split.',
      contains: ['milk'],
    },
  ],
  'greek yogurt': [
    {
      text: 'Sour cream, same amount.',
      contains: ['milk'],
    },
  ],
  butter: [
    {
      text: 'For frying, olive oil, same amount.',
      contains: [],
    },
    {
      text: 'For cakes and quick breads, 3/4 cup oil for each cup of butter. It does not work well for cookies or pastry.',
      contains: [],
    },
  ],
  eggs: [
    {
      text: 'In muffins and cakes, 1/4 cup unsweetened applesauce for each egg.',
      contains: [],
    },
    {
      text: 'In baking or meatballs, 1 tablespoon ground flaxseed stirred into 3 tablespoons water for each egg. Let it thicken for 5 minutes. Neither works where eggs are the dish.',
      contains: [],
    },
  ],
  mayonnaise: [
    {
      text: 'Mashed avocado in a sandwich.',
      contains: [],
    },
    {
      text: 'Plain Greek yogurt, same amount.',
      contains: ['milk'],
    },
  ],
  'cheddar cheese': [
    {
      text: 'Any cheese that melts well, such as pepper jack, American or Swiss.',
      contains: ['milk'],
    },
  ],
  parmesan: [
    {
      text: 'Any hard aged cheese, such as pecorino or asiago.',
      contains: ['milk'],
    },
    {
      text: 'Nutritional yeast, about half as much.',
      contains: [],
    },
  ],
  mozzarella: [
    {
      text: 'Provolone, same amount.',
      contains: ['milk'],
    },
  ],
  ricotta: [
    {
      text: 'Cottage cheese, drained first.',
      contains: ['milk'],
    },
  ],
  'bread crumbs': [
    {
      text: 'Crushed crackers or dry toast, same amount.',
      contains: ['wheat', 'sesame'],
    },
    {
      text: 'Rolled oats in meatloaf or meatballs, same amount.',
      contains: ['wheat'],
    },
  ],
  flour: [
    {
      text: 'To thicken a sauce, half as much cornstarch, stirred into cold water first.',
      contains: [],
    },
  ],
  cornstarch: [
    {
      text: 'To thicken a sauce, twice as much flour, cooked a few minutes longer.',
      contains: ['wheat'],
    },
  ],
  'soy sauce': [
    {
      text: 'Coconut aminos, same amount. It is sweeter and less salty.',
      contains: [],
    },
    {
      text: 'Tamari, same amount. Many brands have no wheat, but read the label.',
      contains: ['soy'],
    },
  ],
  'fish sauce': [
    {
      text: 'Soy sauce, a little less.',
      contains: ['soy', 'wheat'],
    },
  ],
  'oyster sauce': [
    {
      text: 'Hoisin sauce, a little less, because it is sweeter.',
      contains: ['soy', 'wheat', 'sesame'],
    },
  ],
  garlic: [
    {
      text: '1/8 teaspoon garlic powder for each clove.',
      contains: [],
    },
  ],
  onion: [
    {
      text: 'Shallots, leeks or the white part of green onions.',
      contains: [],
    },
    {
      text: '1 tablespoon onion powder for a medium onion.',
      contains: [],
    },
  ],
  shallot: [
    {
      text: 'A smaller amount of onion.',
      contains: [],
    },
  ],
  'green onions': [
    {
      text: 'Chives, or a little finely chopped red onion.',
      contains: [],
    },
  ],
  ginger: [
    {
      text: '1/4 teaspoon ground ginger for each tablespoon of fresh.',
      contains: [],
    },
  ],
  'chicken broth': [
    {
      text: 'Vegetable broth, same amount.',
      contains: [],
    },
    {
      text: 'Water, with a little extra salt and herbs.',
      contains: [],
    },
  ],
  'beef broth': [
    {
      text: 'Vegetable broth, same amount. A spoon of tomato paste makes it richer.',
      contains: [],
    },
  ],
  lemon: [
    {
      text: 'Lime juice, same amount.',
      contains: [],
    },
    {
      text: 'Half as much vinegar.',
      contains: [],
    },
  ],
  lime: [
    {
      text: 'Lemon juice, same amount.',
      contains: [],
    },
  ],
  vinegar: [
    {
      text: 'Lemon juice, same amount.',
      contains: [],
    },
  ],
  'white wine': [
    {
      text: 'Broth with a small splash of vinegar or lemon juice.',
      contains: [],
    },
  ],
  'red wine': [
    {
      text: 'Broth with a small splash of vinegar.',
      contains: [],
    },
  ],
  sugar: [
    {
      text: 'Honey, 3/4 cup for each cup, with a little less liquid in the recipe.',
      contains: ['honey'],
    },
    {
      text: 'Maple syrup, 3/4 cup for each cup, with a little less liquid in the recipe.',
      contains: [],
    },
  ],
  'brown sugar': [
    {
      text: '1 cup white sugar mixed with 1 tablespoon molasses.',
      contains: [],
    },
  ],
  honey: [
    {
      text: 'Maple syrup, same amount.',
      contains: [],
    },
  ],
  'baking powder': [
    {
      text: 'For each teaspoon, 1/4 teaspoon baking soda plus 1/2 teaspoon cream of tartar.',
      contains: [],
    },
  ],
  'tomato sauce': [
    {
      text: 'Half tomato paste and half water.',
      contains: [],
    },
  ],
  'tomato paste': [
    {
      text: '3 tablespoons tomato sauce for each tablespoon, cooked down until thick.',
      contains: [],
    },
  ],
  'ground beef': [
    {
      text: 'Cooked lentils, about the same amount.',
      contains: [],
    },
    {
      text: 'Ground turkey, same amount. Cook it to 165°F.',
      contains: ['meat'],
    },
  ],
  chicken: [
    {
      text: 'Turkey, same amount. Cook it to 165°F.',
      contains: ['meat'],
    },
    {
      text: 'Chickpeas or white beans.',
      contains: [],
    },
    {
      text: 'Firm tofu.',
      contains: ['soy'],
    },
  ],
  pasta: [
    {
      text: 'Any other shape. Follow the time on its box.',
      contains: ['wheat'],
    },
    {
      text: 'Rice, cooked on its own.',
      contains: [],
    },
  ],
  rice: [
    {
      text: 'Quinoa, same amount, about 15 minutes.',
      contains: [],
    },
  ],
  basil: [
    {
      text: '1 teaspoon dried basil for each tablespoon of fresh.',
      contains: [],
    },
  ],
  parsley: [
    {
      text: '1 teaspoon dried parsley for each tablespoon of fresh.',
      contains: [],
    },
  ],
  cilantro: [
    {
      text: 'Parsley with a squeeze of lime.',
      contains: [],
    },
  ],
  'peanut butter': [
    {
      text: 'Sunflower seed butter, same amount.',
      contains: [],
    },
    {
      text: 'Almond butter, same amount.',
      contains: ['nuts', 'peanuts'],
    },
  ],
  'cayenne pepper': [
    {
      text: 'Paprika, for the color without the heat.',
      contains: [],
    },
  ],
};
