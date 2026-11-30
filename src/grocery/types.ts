// Structural subset of the app's Recipe/Ingredient (src/recipes/types.ts on the
// recipe app branch). Defined locally so this folder stands alone; the app's full
// types satisfy these with no conversion.
export interface Ingredient {
  quantity: number | null; // null = "to taste", "a pinch", etc.
  unit: string | null; // raw unit as written ("Tbsp", "cups", "lb"), null for counts
  name: string; // "all-purpose flour", "eggs"
}

export interface Recipe {
  id: string;
  title: string;
  servings?: number | null;
  ingredients: Ingredient[];
}

export interface GroceryItem {
  id: string; // stable key: normalized name + unit family
  name: string; // normalized: lowercase, singular
  quantity: number | null;
  unit: string | null; // canonical unit, null for plain counts
  checked: boolean;
  /** Amount actually bought (same unit as the line), set when checking off. Survives rebuilds. */
  bought?: number;
  recipeIds: string[];
  /** set when the same item could not be merged (e.g. "2 cups" + "1 lb" of cheese) */
  note?: string;
}
