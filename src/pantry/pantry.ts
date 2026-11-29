import type { Recipe } from '../recipes/types.ts';
import { convert, normalizeUnit } from '../grocery/units.ts';
import type { PantryItem } from './types.ts';
import { normalizeName } from './normalize.ts';
import { round } from './match.ts';

export type PantryInput = { name: string; quantity: number | null; unit: string | null };

const now = () => new Date().toISOString();
const newId = () => `pantry_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;

/**
 * Adds to the pantry. If the item already exists and units are compatible,
 * quantities are added together; otherwise the new entry replaces the old one.
 */
export function addToPantry(pantry: PantryItem[], input: PantryInput): PantryItem[] {
  const name = normalizeName(input.name);
  if (!name) return pantry;
  const unit = normalizeUnit(input.unit);
  const existing = pantry.find((p) => p.name === name);
  if (!existing) return [...pantry, { id: newId(), name, quantity: input.quantity, unit, updatedAt: now() }];

  let merged: PantryItem;
  const converted = existing.quantity !== null && input.quantity !== null ? convert(input.quantity, unit, existing.unit) : null;
  if (converted !== null) merged = { ...existing, quantity: round(existing.quantity! + converted), updatedAt: now() };
  else merged = { ...existing, quantity: input.quantity, unit, updatedAt: now() };
  return pantry.map((p) => (p.id === existing.id ? merged : p));
}

export function setPantryItem(pantry: PantryItem[], id: string, changes: Partial<PantryInput>): PantryItem[] {
  return pantry.map((p) =>
    p.id !== id
      ? p
      : {
          ...p,
          ...(changes.name !== undefined && { name: normalizeName(changes.name) }),
          ...(changes.quantity !== undefined && { quantity: changes.quantity }),
          ...(changes.unit !== undefined && { unit: normalizeUnit(changes.unit) }),
          updatedAt: now(),
        },
  );
}

export function removeFromPantry(pantry: PantryItem[], id: string): PantryItem[] {
  return pantry.filter((p) => p.id !== id);
}

/** After shopping: move checked grocery lines into the pantry. */
export function addGroceriesToPantry(pantry: PantryItem[], bought: PantryInput[]): PantryItem[] {
  return bought.reduce(addToPantry, pantry);
}

/**
 * "I cooked this": subtracts a recipe's ingredients from the pantry.
 * Items that hit zero are removed. Items with unknown amount are left alone.
 * GUESS: we don't auto-remove "have some" items, since we can't know if you ran out.
 */
export function cookRecipe(pantry: PantryItem[], recipe: Recipe): PantryItem[] {
  let next = pantry;
  for (const ing of recipe.ingredients) {
    const name = normalizeName(ing.name);
    const item = next.find((p) => p.name === name);
    if (!item || item.quantity === null || ing.quantity === null) continue;
    const used = convert(ing.quantity, normalizeUnit(ing.unit), item.unit);
    if (used === null) continue;
    const left = round(item.quantity - used);
    next = left <= 0 ? next.filter((p) => p.id !== item.id) : next.map((p) => (p.id === item.id ? { ...p, quantity: left, updatedAt: now() } : p));
  }
  return next;
}
