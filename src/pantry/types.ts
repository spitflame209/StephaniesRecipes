/**
 * A thing you have at home.
 *
 * quantity === null means "I have some, amount unknown". GUESS: we treat that
 * as "enough" for any recipe, so it removes the item from the grocery list.
 * This keeps pantry entry fast (you can just tick "flour") at the cost of
 * occasionally running out.
 */
export type PantryItem = {
  id: string;
  /** Normalized with normalizeName(): lowercase, singular, no prep words. */
  name: string;
  quantity: number | null;
  /** Canonical unit from grocery/units normalizeUnit(), or null for counts. */
  unit: string | null;
  updatedAt: string;
};
