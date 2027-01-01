# DarsNest

Plans dinner from what is already in the kitchen, writes the shopping list for the rest, and keeps count of what a household saves by eating in.

Live beta: https://merdenoms82-collab.github.io/food-ai-trainer/

DarsNest is a static site. It has no accounts, no server and no tracking. A kitchen is saved in the browser it was typed into, and the app opens without a connection after the first visit.

## Development

Needs Node 22.12 or newer.

```sh
npm install
npm run dev          # http://localhost:5173
npm run lint
npm test             # unit tests
npm run test:e2e     # browser tests, against a production build
```

The first run of the browser tests needs `npx playwright install chromium`.

## Layout

| Path            | What is in it                                                       |
| --------------- | ------------------------------------------------------------------- |
| `src/data`      | Foods, recipes, substitutions and the words the food parser knows   |
| `src/domain`    | Planning, scaling, allergens, shopping and prep, without any markup |
| `src/state`     | The kitchen in memory, its stored format, backups and undo          |
| `src/ui`        | Pages, sheets, cook mode and setup                                  |
| `src/lib`       | Small helpers for dates, text, markup and the DOM                   |
| `public/images` | Recipe photos, and sprite sheets for quick add                      |
| `tests/unit`    | Logic tests                                                         |
| `tests/e2e`     | Whole flows in a browser, including old kitchens and offline use    |

Markup names its handlers in data attributes (`data-click="open-recipe"`), and the modules in `src/ui` register them with `on()`. The `html` template tag escapes every value.

## Rules worth knowing

**Saved kitchens must keep working.** They exist only on people's devices. Don't change `STORAGE_KEY`, a recipe's `id`, or the meaning of a field in `src/state/schema.js`. New fields are fine when old kitchens load without them.

**A new picture needs a new file name.** Browsers keep pictures by address and will not fetch a replaced file again.

**Allergens come from the catalog.** A new food needs `contains`, `mayContain` and `oftenContains` checked in `src/data/foods.js`.

## Prices

Food prices are in `src/data/foods.js`, as the price of one pack. They were last checked in December 2026 against:

- Bureau of Labor Statistics average prices for November 2026: meat, eggs, butter, cheddar, flour, sugar, rice, pasta, bread and wine
- The USDA weekly retail report for specialty crops, December 18, 2026: most fruit and vegetables
- Walmart shelf prices, late 2026: seafood, herbs, cheese, cans and jars. These are on the low side, so the catalog sits a little above them.

Foods without a good source keep an earlier estimate. What a recipe costs is the share of each pack that goes in the dish, oil and spices included. The shopping list counts full packs. Staples the week needs are listed apart, and are only in the total once someone adds them.

The nest counts only the dinners that stood in for takeout: one a week at $10 a person, until the household changes either on the Nest page. Both defaults are estimates, in `DEFAULT_TAKEOUT`.

## Adding a recipe

1. Add the record to the matching file in `src/data/recipes`. Ingredient names must exist in `src/data/foods.js`.
2. Write the steps in your own words and link the recipe they are based on in `source`.
3. Add an 800 × 640 photo as `public/images/recipes/<id without r_, with dashes>.jpg`, with its credit and page in `photo`.
4. Run `npm test`, which checks that every recipe is complete.

If a topping or an easy swap is all that keeps a recipe from a vegan or dairy-free household, list it in `src/data/recipe-versions.js`.

## Publishing

Every push to `main` is tested, built and published by GitHub Actions. To undo a release, revert its commit.

The beta build asks search engines to stay away. To open the site to everyone:

1. Fill in `OWNER` in `src/config.js`. The privacy page and terms show it.
2. Change `npm run build` to `npm run build:public` in `.github/workflows/deploy-pages.yml`.

If the site moves to another address, update the link preview addresses in `index.html`. Kitchens are saved per address, so people need to make a backup first and bring it back at the new one.

## Credits

Every photo is credited on the site's Credits page. Recipes link the original they are based on. The fonts are Newsreader and Hanken Grotesk, under the SIL Open Font License in `public/fonts`.
