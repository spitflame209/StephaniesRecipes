/**
 * Turns "2 Large Eggs, beaten" style names into a key used to match pantry
 * items against recipe ingredients and grocery lines.
 *
 * GUESS: simple rules, not a food dictionary. Should be swapped for the
 * grocery thread's name normalizer if it exports one, so both sides match.
 */
const PREP_WORDS = new Set([
  'fresh', 'freshly', 'chopped', 'diced', 'minced', 'sliced', 'grated',
  'shredded', 'large', 'medium', 'small', 'ground', 'beaten', 'softened',
  'melted', 'room', 'temperature', 'finely', 'roughly', 'peeled', 'to', 'taste',
]);

function singular(word: string): string {
  if (word.length <= 3) return word;
  if (word.endsWith('ies')) return word.slice(0, -3) + 'y'; // berries -> berry
  if (word.endsWith('oes')) return word.slice(0, -2); // tomatoes -> tomato
  if (/(ches|shes|sses|xes)$/.test(word)) return word.slice(0, -2); // peaches -> peach
  if (word.endsWith('s') && !word.endsWith('ss')) return word.slice(0, -1);
  return word;
}

export function normalizeName(raw: string): string {
  const words = raw
    .toLowerCase()
    .split(',')[0] // drop ", beaten" style trailing notes
    .replace(/\(.*?\)/g, ' ')
    .replace(/[^a-z\s-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w && !PREP_WORDS.has(w));
  return words.map(singular).join(' ').trim();
}

/**
 * GUESS: things almost everyone has, ignored when deciding "can I make this"
 * (but still listed if a recipe needs them and you're out). Editable later.
 */
export const DEFAULT_STAPLES = ['salt', 'pepper', 'black pepper', 'water', 'oil', 'olive oil', 'vegetable oil'];
