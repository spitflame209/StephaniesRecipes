import type { Recipe } from '../recipes/types.ts';
import { normalizeUnit } from '../grocery/units.ts';
import type { PantryItem } from './types.ts';
import { indexPantry, shortfall } from './match.ts';
import { DEFAULT_STAPLES, normalizeName } from './normalize.ts';

export type MissingIngredient = { name: string; quantity: number | null; unit: string | null };

export type RecipeSuggestion = {
  recipe: Recipe;
  canMake: boolean;
  missing: MissingIngredient[];
  /** Share of non-staple ingredients you have, 0..1. */
  coverage: number;
};

export type SuggestOptions = {
  /** Ignored when deciding canMake. Defaults to DEFAULT_STAPLES. */
  staples?: string[];
  /** Recipes missing more than this many ingredients are left out. GUESS default: 2. */
  maxMissing?: number;
};

/**
 * Ranks recipes by how much of them you can make from the pantry.
 * Makeable recipes first, then "missing 1", "missing 2", ...
 */
export function suggestRecipes(recipes: Recipe[], pantryItems: PantryItem[], opts: SuggestOptions = {}): RecipeSuggestion[] {
  const staples = new Set((opts.staples ?? DEFAULT_STAPLES).map(normalizeName));
  const maxMissing = opts.maxMissing ?? 2;
  const pantry = indexPantry(pantryItems);

  const results: RecipeSuggestion[] = [];
  for (const recipe of recipes) {
    const missing: MissingIngredient[] = [];
    let counted = 0;
    let have = 0;
    for (const ing of recipe.ingredients) {
      const name = normalizeName(ing.name);
      if (!name || staples.has(name)) continue;
      counted++;
      const unit = normalizeUnit(ing.unit);
      const left = shortfall(ing.quantity, unit, pantry.get(name));
      if (left === 0) have++;
      else missing.push({ name, quantity: left, unit });
    }
    if (counted === 0 || missing.length > maxMissing) continue;
    results.push({ recipe, canMake: missing.length === 0, missing, coverage: have / counted });
  }
  return results.sort(
    (a, b) => a.missing.length - b.missing.length || b.coverage - a.coverage || a.recipe.title.localeCompare(b.recipe.title),
  );
}
