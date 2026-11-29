import type { GroceryItem } from '../grocery/types.ts';
import type { PantryItem } from './types.ts';
import { indexPantry, shortfall } from './match.ts';

/**
 * Removes what you already have from an aggregated grocery list.
 * Lines fully covered by the pantry are dropped; partly covered lines keep
 * only the amount you still need. Input arrays are not modified.
 */
export function subtractPantry(groceryItems: GroceryItem[], pantryItems: PantryItem[]): GroceryItem[] {
  const pantry = indexPantry(pantryItems);
  const out: GroceryItem[] = [];
  for (const item of groceryItems) {
    const left = shortfall(item.quantity, item.unit, pantry.get(item.name));
    if (left === 0) continue;
    out.push(left === item.quantity ? item : { ...item, quantity: left });
  }
  return out;
}
