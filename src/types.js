/**
 * @typedef {'milk'|'eggs'|'fish'|'shellfish'|'nuts'|'peanuts'|'wheat'|'soy'|'sesame'|'pork'|'beef'|'meat'|'honey'} Allergen
 *   Anything a household can leave out, allergen or not.
 */

/**
 * @typedef {object} Food
 * @property {string} unit How the kitchen counts it: "cup", "lb", "whole"
 * @property {number} packSize Units in the pack a store sells
 * @property {number} price Estimated price of one pack
 * @property {string} aisle
 * @property {number} [shelfLife] Days it keeps in the fridge
 * @property {boolean} [staple] Assumed to be at home, such as oil and spices
 * @property {string} [soldAs] Package name, when it differs from the unit
 * @property {string} [shelf] Quick-add shelf
 * @property {Allergen[]} [contains]
 * @property {Allergen[]} [mayContain] Held by some brands, so the label is worth reading
 * @property {Allergen[]} [oftenContains] Held by enough brands that the recipe is left out
 * @property {{ sheet: string, index: number, pexelsId: number }} [photo]
 * @property {boolean} [custom] Added by a family recipe
 */

/**
 * @typedef {object} Ingredient
 * @property {string} food Name in the food catalog
 * @property {number} amount In the food's own unit
 * @property {string} label Name as the recipe writes it
 * @property {string} measure Amount as the recipe writes it
 */

/**
 * @typedef {object} RecipeRecord
 * @property {string} id Saved in kitchens, so it never changes
 * @property {string} name
 * @property {string} category
 * @property {number} minutes Start to finish
 * @property {string} [wait] Time on top of that, such as "4 hours to marinate"
 * @property {boolean} [kidFriendly]
 * @property {boolean} [goodForLunch] A dinner that is quick enough for lunch
 * @property {boolean} [lightMeal] Too small to be planned as a dinner
 * @property {Ingredient[]} ingredients
 * @property {string[]} steps
 * @property {{ item: string, target: string }[]} [temperatures]
 * @property {object} [prep] What can be done ahead on prep day
 * @property {{ name: string, makes: string, keeps: string, amounts: string[], steps: string[] }} [jar]
 *   A dry mix made once and used over many batches. Its amounts never scale.
 * @property {{ site?: string, url?: string, rating?: number, votes?: number, checked?: string, adapted?: string, servings: number }} source
 * @property {{ credit: string, page: string, license?: string, licenseUrl?: string, brightened?: boolean }} [photo]
 */

/**
 * A recipe sized for the household.
 *
 * @typedef {RecipeRecord & {
 *   batch: number,
 *   servingsMade: number,
 *   servingsEaten: number,
 *   homeCost: number,
 *   allergens: Set<Allergen>,
 *   possibleAllergens: Set<Allergen>,
 *   original: { ingredients: Ingredient[], steps: string[], homeCost: number },
 *   record: RecipeRecord,
 *   changes: string,
 *   family?: boolean,
 *   deleted?: boolean,
 * }} Recipe
 */

/**
 * A change that makes a recipe suit a household without a food.
 *
 * @typedef {object} RecipeChange
 * @property {Allergen} without
 * @property {string} note What is different, such as "without the parmesan"
 * @property {string} [name] A name that still fits
 * @property {string[]} [drop] Labels of ingredients to leave off
 * @property {Record<string, { food: string, label: string }>} [swap] By label
 * @property {[from: string, to: string][]} [steps] Text to replace in the steps
 */

/** @typedef {'breakfast'|'lunch'|'dinner'} Meal */

/** @typedef {{ size: number, diet: string, avoid: Allergen[], alsoAvoid: string }} Household */

/** @typedef {{ food: string, quantity: number, useBy: string | null }} PantryItem */

/**
 * @typedef {object} CookedMeal
 * @property {string} recipeId
 * @property {string} date
 * @property {Meal | 'extra'} meal
 * @property {number} [saved] Dollars kept by not eating out
 * @property {PantryItem[]} [used] Taken off the pantry, so a mistake can be undone
 * @property {boolean} [leftovers]
 */

/**
 * Everything a person has saved. `state/schema.js` converts it to and from the stored form.
 *
 * @typedef {object} Kitchen
 * @property {Household | null} household
 * @property {PantryItem[]} pantry
 * @property {string[]} otherItems Food at home that no recipe uses
 * @property {Record<Meal, Record<string, string | null>>} meals Recipe id by date. A dinner can also be "open", "out" or "L:<id>" for leftovers
 * @property {Record<string, string>} picked Dinners chosen by hand, which replanning keeps
 * @property {Record<string, string[]>} sides
 * @property {CookedMeal[]} cooked
 * @property {{ date: string, recipeId: string, dismissed?: boolean } | null} lastDinner
 * @property {{ date: string, recipeId: string }[]} missedDinners Planned for days the app was not opened
 * @property {Record<string, boolean>} staples Staples that are at home
 * @property {{ nights: number, price: number }} takeout Nights a week, and dollars a person
 * @property {number} budget
 * @property {{ name: string, amount: number }} goal
 * @property {'best'|'use'|'none'|'save'} pickMode
 * @property {string[]} passedOver
 * @property {Record<string, boolean>} checkedOff
 * @property {{ name: string, staple?: string, checked?: boolean }[]} extras
 * @property {Record<string, boolean>} favorites
 * @property {Record<string, string>} notes
 * @property {Record<string, number>} timesAdded
 * @property {Record<string, number>} batches
 * @property {object[]} familyRecipes
 * @property {Record<string, { unit: string, price: number }>} customFoods
 * @property {{ weekday: number | null, done: Record<string, object> }} prep
 * @property {boolean} [welcomed]
 */

export {};
