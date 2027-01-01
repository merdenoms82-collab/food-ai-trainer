/**
 * What can be left off or swapped in a published recipe, so that it also suits a household
 * without that food. Only toppings, extras the recipe calls optional and plain swaps are
 * listed, never the heart of a dish. `label` is the ingredient's label in the recipe.
 *
 * Steps are matched by their exact text. A test checks that every entry still applies.
 *
 * @type {Record<string, import('../types.js').RecipeChange[]>}
 */
export const recipeChanges = {
  r_penne_arrabbiata: [
    {
      without: 'milk',
      drop: ['Parmesan, to Serve'],
      steps: [['Serve with the parmesan and parsley.', 'Serve with the parsley.']],
      note: 'without the parmesan',
    },
  ],
  r_aglio_olio: [
    {
      without: 'milk',
      drop: ['Parmesan, to Serve'],
      steps: [['Stir in the parsley and top with the parmesan.', 'Stir in the parsley.']],
      note: 'without the parmesan',
    },
  ],
  r_huevos_rancheros: [
    {
      without: 'milk',
      drop: ['Monterey Jack, optional'],
      steps: [[' and sprinkle with the cheese.', '.']],
      note: 'without the cheese',
    },
  ],
  r_chilaquiles: [
    {
      without: 'eggs',
      drop: ['Eggs, optional'],
      steps: [
        [
          'While it simmers, fry the eggs in a little oil in another pan. Cook the eggs until the yolk and white are firm. Slice',
          'While it simmers, slice',
        ],
        ['radish, avocado and eggs.', 'radish and avocado.'],
      ],
      note: 'without the eggs',
    },
    {
      without: 'milk',
      drop: ['Feta or Cotija'],
      steps: [['topped with the cheese, radish', 'topped with the radish']],
      note: 'without the cheese',
    },
  ],
  r_crispy_tofu_stir_fry: [
    {
      without: 'honey',
      swap: { 'Honey or Maple Syrup': { food: 'maple syrup', label: 'Maple Syrup' } },
      steps: [['water, honey, vinegar', 'water, maple syrup, vinegar']],
      note: 'with maple syrup',
    },
  ],
  r_sweet_potato_tacos: [
    {
      without: 'milk',
      drop: ['Crumbled Feta'],
      steps: [['then the avocado dip and feta.', 'then the avocado dip.']],
      note: 'without the feta',
    },
  ],
  r_turkey_avocado_wrap: [
    {
      without: 'milk',
      drop: ['Parmesan, optional'],
      steps: [['garlic, 1/2 tsp salt and the parmesan until', 'garlic and 1/2 tsp salt until']],
      note: 'without the parmesan',
    },
  ],
  r_beef_tacos: [
    {
      without: 'milk',
      drop: ['Shredded Cheese', 'Sour Cream, to Serve'],
      steps: [
        [
          "dice the tomatoes, shred the lettuce and grate the cheese if it isn't already.",
          'dice the tomatoes and shred the lettuce.',
        ],
        [
          'Add the cheese first so it melts, then the lettuce, tomato, onion and sour cream.',
          'Add the lettuce, tomato and onion.',
        ],
      ],
      note: 'without the cheese and sour cream',
    },
  ],
  r_avocado_toast_eggs: [
    {
      without: 'eggs',
      name: 'Avocado Toast',
      drop: ['Fried Egg, optional'],
      steps: [
        [
          'If you want the egg, heat a little oil in a small nonstick skillet over medium heat. Crack in the egg and cook until the white is set, then flip it or cover the pan. Cook the eggs until the yolk and white are firm.',
          '',
        ],
        ['Set the egg on top, add', 'Add'],
      ],
      note: 'without the egg',
    },
  ],
  r_greek_yogurt_parfait: [
    {
      without: 'milk',
      name: 'Homemade Granola',
      drop: ['Greek Yogurt, to Serve'],
      steps: [[' Layer it with the yogurt.', '']],
      note: 'without the yogurt',
    },
  ],
  r_overnight_oats: [
    {
      without: 'milk',
      swap: { Milk: { food: 'almond milk', label: 'Almond Milk' } },
      steps: [
        ['Pour in the milk', 'Pour in the almond milk'],
        ['thickens the milk', 'thickens the almond milk'],
        ['a splash of milk', 'a splash of almond milk'],
      ],
      note: 'with almond milk',
    },
  ],
  r_pb_banana_smoothie: [
    {
      without: 'milk',
      swap: { 'Almond Milk or Any Milk': { food: 'almond milk', label: 'Almond Milk' } },
      drop: ['Chocolate Chips, optional'],
      steps: [
        ['Pour the milk', 'Pour the almond milk'],
        ['a splash more milk', 'a splash more almond milk'],
        [' and top with the chocolate chips if you like.', '.'],
      ],
      note: 'with almond milk and without the chocolate chips',
    },
  ],
  r_smoked_salmon_bagels: [
    {
      without: 'milk',
      drop: ['Cream Cheese, to Serve'],
      steps: [['the cream cheese, salmon and', 'the salmon and']],
      note: 'without the cream cheese',
    },
    {
      without: 'eggs',
      drop: ['Egg White, optional'],
      steps: [['brush with the egg white and sprinkle', 'and sprinkle']],
      note: 'without the egg white',
    },
  ],
  r_sweet_potato_hash: [
    {
      without: 'eggs',
      drop: ['Fried Eggs, optional'],
      steps: [
        [
          ' In another pan, fry the eggs in a little oil. Cook the eggs until the yolk and white are firm.',
          '',
        ],
        ['green onions, eggs, ', 'green onions, '],
      ],
      note: 'without the eggs',
    },
    {
      without: 'milk',
      drop: ['Sour Cream, optional'],
      steps: [[', sour cream and salsa', ' and salsa']],
      note: 'without the sour cream',
    },
  ],
  r_carrot_cake_mix_jar: [
    {
      without: 'nuts',
      drop: ['Walnuts, optional'],
      steps: [['Fold in the carrots and the walnuts.', 'Fold in the carrots.']],
      note: 'without the walnuts',
    },
  ],
  r_apple_oatmeal_mix_jar: [
    {
      without: 'nuts',
      drop: ['Chopped Walnuts, optional'],
      steps: [[' Top with the walnuts.', '']],
      note: 'without the walnuts',
    },
  ],
  r_one_pan_spaghetti: [
    {
      without: 'milk',
      drop: ['Grated Parmesan'],
      steps: [['Top with the parmesan.', '']],
      note: 'without the parmesan',
    },
  ],
  r_chicken_korma: [
    {
      without: 'nuts',
      drop: ['Almond Butter, optional'],
      steps: [['coconut milk, almond butter and sugar', 'coconut milk and sugar']],
      note: 'without the almond butter',
    },
  ],
  r_bratwurst_bean_soup: [
    {
      without: 'milk',
      drop: ['Parmesan, to Serve'],
      steps: [
        [
          'Taste, add salt and pepper, and top with the parmesan.',
          'Taste and add salt and pepper.',
        ],
      ],
      note: 'without the parmesan',
    },
  ],
  r_bulgur_veggie_chili: [
    {
      without: 'milk',
      drop: ['Grated Cheddar, for Topping'],
      steps: [['Taste for salt and top each bowl with the cheddar.', 'Taste for salt.']],
      note: 'without the cheddar',
    },
  ],
  r_french_toast_casserole: [
    {
      without: 'nuts',
      drop: ['Sliced Almonds'],
      steps: [['Scatter the almonds over the top and cover with foil.', 'Cover with foil.']],
      note: 'without the almonds',
    },
  ],
  r_zucchini_loaf: [
    {
      without: 'nuts',
      drop: ['Walnuts, optional'],
      steps: [['are left, then fold in the walnuts.', 'are left.']],
      note: 'without the walnuts',
    },
  ],
  r_tofu_scramble: [
    {
      without: 'milk',
      drop: ['Cheddar, optional'],
      steps: [['Take it off the heat and top with the cheddar.', 'Take it off the heat.']],
      note: 'without the cheddar',
    },
  ],
  r_pumpkin_breakfast_cookies: [
    {
      without: 'nuts',
      drop: ['Walnuts, optional'],
      steps: [['Fold in the raisins and walnuts.', 'Fold in the raisins.']],
      note: 'without the walnuts',
    },
  ],
  r_avocado_chicken_salad: [
    {
      without: 'eggs',
      drop: ['Eggs, optional'],
      steps: [
        [
          'Meanwhile lower the eggs into another pan of boiling water and cook 10 minutes. Cool them in cold water, peel and quarter.',
          '',
        ],
        [' Top with the eggs.', ''],
      ],
      note: 'without the eggs',
    },
  ],
  r_sweet_potato_casserole: [
    {
      without: 'nuts',
      drop: ['Pecans or Walnuts, optional'],
      name: 'Sweet Potato Casserole with Crumb Topping',
      steps: [['crumbs, then mix in the nuts.', 'crumbs.']],
      note: 'without the nuts',
    },
  ],
  r_zucchini_fritters: [
    {
      without: 'milk',
      drop: ['Sour Cream, to Serve'],
      steps: [[' Serve with the sour cream.', '']],
      note: 'without the sour cream',
    },
  ],
  r_carrot_raisin_couscous: [
    {
      without: 'nuts',
      drop: ['Walnuts, optional'],
      steps: [['couscous, oil, walnuts, cinnamon', 'couscous, oil, cinnamon']],
      note: 'without the walnuts',
    },
  ],
  r_cinnamon_baked_apples: [
    {
      without: 'nuts',
      drop: ['Walnuts, optional'],
      steps: [
        ['Pack in the filling, scatter on the walnuts and top', 'Pack in the filling and top'],
      ],
      note: 'without the walnuts',
    },
  ],
};
