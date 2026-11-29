import { convert } from '../grocery/units.ts';
import type { PantryItem } from './types.ts';

/**
 * How much of `needQty needUnit` the pantry still lacks.
 * Returns 0 if covered, the shortfall (in needUnit) if partially covered,
 * or needQty when units can't be compared.
 */
export function shortfall(
  needQty: number | null,
  needUnit: string | null,
  have: PantryItem | undefined,
): number | null {
  if (!have) return needQty;
  if (have.quantity === null) return 0; // "have some" counts as enough (GUESS)
  if (needQty === null) return have.quantity > 0 ? 0 : null; // "a pinch" etc.
  const haveInNeedUnit = convert(have.quantity, have.unit, needUnit);
  // GUESS: incompatible units (e.g. "2 onions" vs "1 lb onion") -> assume you
  // have enough if you have any. Better than telling you to buy what you own.
  if (haveInNeedUnit === null) return have.quantity > 0 ? 0 : needQty;
  return Math.max(0, round(needQty - haveInNeedUnit));
}

export function indexPantry(pantry: PantryItem[]): Map<string, PantryItem> {
  return new Map(pantry.map((p) => [p.name, p]));
}

export function round(n: number): number {
  return Math.round(n * 100) / 100;
}
