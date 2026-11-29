/**
 * The structured recipe format shared by the whole app.
 * Meal planning, grocery lists and pantry features build on these types,
 * so change them with care.
 */

export type Ingredient = {
  id: string;
  /** How much, e.g. 1.5. null when the recipe gives no amount ("salt to taste"). */
  quantity: number | null;
  /** Unit as written, e.g. "cup", "tbsp", "g". null for countable items ("2 eggs"). */
  unit: string | null;
  /** What it is, e.g. "all-purpose flour". */
  name: string;
  /** Extra detail that is not part of the name, e.g. "finely chopped". */
  note?: string;
};

export type Recipe = {
  id: string;
  title: string;
  servings: number | null;
  prepMinutes: number | null;
  cookMinutes: number | null;
  ingredients: Ingredient[];
  /** One entry per step, in order. */
  steps: string[];
  notes: string;
  /** Where the recipe came from (a website, a cookbook, Grandma). */
  source?: string;
  /** ISO timestamps. */
  createdAt: string;
  updatedAt: string;
};

export function newId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

export function emptyIngredient(): Ingredient {
  return { id: newId(), quantity: null, unit: null, name: '' };
}

export function emptyRecipe(): Recipe {
  const now = new Date().toISOString();
  return {
    id: newId(),
    title: '',
    servings: null,
    prepMinutes: null,
    cookMinutes: null,
    ingredients: [emptyIngredient()],
    steps: [''],
    notes: '',
    createdAt: now,
    updatedAt: now,
  };
}
