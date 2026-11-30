import type { GroceryItem, Recipe } from './types.ts';
import { normalizeName } from './names.ts';
import { bestUnit, isMetric, normalizeUnit, roundQty, toBase, unitFamily } from './units.ts';
import type { MealPlan } from '../plan/mealPlan.ts';

interface Bucket {
  name: string;
  family: string; // 'volume' | 'weight' | 'count' | 'unit:<raw>'
  base: number | null; // summed in base units (ml/g) or count; null if any "to taste"
  hasQty: boolean;
  unit: string | null; // for count / unknown-unit buckets
  metricVotes: number;
  usVotes: number;
  recipeIds: Set<string>;
}

/**
 * Builds a merged grocery list from a meal plan.
 * - Same ingredient + compatible units are summed (1 cup + 4 tbsp milk = 1 1/4 cup).
 * - Incompatible units (2 cups shredded cheese + 8 oz cheese) stay as separate lines
 *   with a note, since volume-to-weight needs density data we don't have.
 * - Recipes are scaled when the plan entry asks for different servings.
 */
export function buildGroceryList(plan: MealPlan, recipes: Recipe[]): GroceryItem[] {
  const byId = new Map(recipes.map((r) => [r.id, r]));
  const buckets = new Map<string, Bucket>();

  for (const entry of plan.entries) {
    const recipe = byId.get(entry.recipeId);
    if (!recipe) continue;
    const scale = entry.servings && recipe.servings ? entry.servings / recipe.servings : 1;

    for (const ing of recipe.ingredients) {
      const name = normalizeName(ing.name);
      const unit = normalizeUnit(ing.unit);
      const fam = unitFamily(unit);
      const familyKey = fam ?? `unit:${unit}`;
      const key = `${name}|${familyKey}`;

      let b = buckets.get(key);
      if (!b) {
        b = { name, family: familyKey, base: 0, hasQty: false, unit: fam === 'volume' || fam === 'weight' ? null : unit, metricVotes: 0, usVotes: 0, recipeIds: new Set() };
        buckets.set(key, b);
      }
      b.recipeIds.add(recipe.id);
      if (isMetric(unit)) b.metricVotes++; else b.usVotes++;

      if (ing.quantity == null) continue; // "salt to taste": listed, no amount added
      const q = ing.quantity * scale;
      const add = fam === 'volume' || fam === 'weight' ? toBase(q, unit as string)! : q;
      b.base = (b.base ?? 0) + add;
      b.hasQty = true;
    }
  }

  const items: GroceryItem[] = [];
  for (const [key, b] of buckets) {
    let quantity: number | null = null;
    let unit: string | null = b.unit;
    if (b.hasQty && b.base != null) {
      if (b.family === 'volume' || b.family === 'weight') {
        const best = bestUnit(b.base, b.family, b.metricVotes > b.usVotes);
        quantity = roundQty(best.quantity);
        unit = best.unit;
      } else {
        quantity = b.family === 'count' ? Math.ceil(b.base - 1e-9) : roundQty(b.base);
      }
    }
    items.push({ id: key, name: b.name, quantity, unit, checked: false, recipeIds: [...b.recipeIds] });
  }

  // Flag the same ingredient appearing in more than one unit family.
  const counts = new Map<string, number>();
  for (const it of items) counts.set(it.name, (counts.get(it.name) ?? 0) + 1);
  for (const it of items) {
    if ((counts.get(it.name) ?? 0) > 1) it.note = 'Also listed in another unit; could not combine.';
  }

  return items.sort((a, b) => a.name.localeCompare(b.name));
}

/** Toggle check-off. Returns a new list (immutable, so it works with React state). Unchecking forgets the bought amount. */
export function toggleChecked(items: GroceryItem[], id: string): GroceryItem[] {
  return items.map((it) => {
    if (it.id !== id) return it;
    if (it.checked) {
      const { bought: _, ...rest } = it;
      return { ...rest, checked: false };
    }
    return { ...it, checked: true };
  });
}

/** Check an item off, recording how much was actually bought (in the line's unit). */
export function checkOff(items: GroceryItem[], id: string, bought: number | null): GroceryItem[] {
  return items.map((it) => {
    if (it.id !== id) return it;
    const { bought: _, ...rest } = it;
    return bought === null ? { ...rest, checked: true } : { ...rest, checked: true, bought };
  });
}

/** The line as it was actually bought: the bought amount replaces the list amount. */
export function asBought(it: GroceryItem): GroceryItem {
  return it.bought === undefined ? it : { ...it, quantity: it.bought };
}

/**
 * Rebuild after the plan changes but keep check marks (and bought amounts)
 * the user already made, matched by item id.
 */
export function rebuildKeepingChecks(previous: GroceryItem[], next: GroceryItem[]): GroceryItem[] {
  const checked = new Map(previous.filter((i) => i.checked).map((i) => [i.id, i]));
  return next.map((it) => {
    const prev = checked.get(it.id);
    if (!prev) return it;
    return prev.bought === undefined ? { ...it, checked: true } : { ...it, checked: true, bought: prev.bought };
  });
}

/** Unchecked first, checked sink to the bottom. */
export function sortForShopping(items: GroceryItem[]): GroceryItem[] {
  return [...items].sort((a, b) => Number(a.checked) - Number(b.checked) || a.name.localeCompare(b.name));
}

const FRACTIONS: Array<[number, string]> = [[0.25, '1/4'], [0.5, '1/2'], [0.75, '3/4'], [1 / 3, '1/3'], [2 / 3, '2/3']];

export function formatItem(it: GroceryItem): string {
  if (it.quantity == null) return it.name;
  const whole = Math.floor(it.quantity);
  const frac = it.quantity - whole;
  const f = FRACTIONS.find(([v]) => Math.abs(v - frac) < 0.02);
  let qty: string;
  if (frac < 0.02) qty = String(whole);
  else if (f) qty = whole ? `${whole} ${f[1]}` : f[1];
  else qty = String(Math.round(it.quantity * 100) / 100);
  const unit = it.unit && it.quantity > 1 && PLURAL_UNITS.has(it.unit) ? `${it.unit}s` : it.unit;
  return unit ? `${qty} ${unit} ${it.name}` : `${qty} ${it.quantity > 1 ? plural(it.name) : it.name}`;
}

const PLURAL_UNITS = new Set(['cup', 'pint', 'quart', 'gallon']);

/** Display-only plural for counted items: "6 eggs", "2 tomatoes". */
function plural(name: string): string {
  if (/[^aeiou]y$/.test(name)) return name.slice(0, -1) + 'ies';
  if (/(s|x|ch|sh)$/.test(name)) return name + 'es';
  if (/(tomato|potato)$/.test(name)) return name + 'es';
  return name + 's';
}
