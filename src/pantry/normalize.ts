/**
 * Pantry uses the grocery list's name normalizer so pantry items and
 * grocery lines match ("2 Large Eggs" and "egg" both become "egg").
 */
export { normalizeName } from '../grocery/names.ts';

/**
 * GUESS: things almost everyone has, ignored when deciding "can I make this"
 * (but still listed if a recipe needs them and you're out). Editable later.
 */
export const DEFAULT_STAPLES = ['salt', 'pepper', 'black pepper', 'water', 'oil', 'olive oil', 'vegetable oil'];
