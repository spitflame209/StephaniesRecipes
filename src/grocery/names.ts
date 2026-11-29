// Ingredient name normalization so "Eggs", "egg" and "large eggs" merge.

// GUESS: descriptors that don't change what you buy. Kept deliberately short;
// "brown sugar" vs "sugar" must stay separate.
const DROP_WORDS = new Set([
  'large', 'medium', 'small', 'fresh', 'chopped', 'diced', 'minced', 'sliced',
  'grated', 'shredded', 'softened', 'melted', 'room-temperature', 'finely', 'roughly',
  'peeled', 'divided', 'packed', 'optional',
]);

const IRREGULAR: Record<string, string> = {
  tomatoes: 'tomato', potatoes: 'potato', leaves: 'leaf', loaves: 'loaf',
  halves: 'half', knives: 'knife', cherries: 'cherry', berries: 'berry',
  strawberries: 'strawberry', blueberries: 'blueberry', raspberries: 'raspberry',
};

// Words ending in "s" that are not plurals.
const KEEP_S = new Set(['asparagus', 'hummus', 'couscous', 'molasses', 'swiss', 'brussels', 'grits', 'oats', 'lentils', 'chickpeas']);

function singular(word: string): string {
  if (IRREGULAR[word]) return IRREGULAR[word];
  if (KEEP_S.has(word) || word.length <= 3) return word;
  if (word.endsWith('ies')) return word.slice(0, -3) + 'y';
  if (/(ches|shes|xes|sses)$/.test(word)) return word.slice(0, -2);
  if (word.endsWith('s') && !word.endsWith('ss')) return word.slice(0, -1);
  return word;
}

export function normalizeName(raw: string): string {
  const base = raw
    .toLowerCase()
    .replace(/\(.*?\)/g, ' ') // drop parentheticals: "butter (softened)"
    .split(',')[0] // drop trailing prep notes: "onion, diced"
    .replace(/[^a-z\s-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w && !DROP_WORDS.has(w));
  if (base.length === 0) return raw.trim().toLowerCase();
  base[base.length - 1] = singular(base[base.length - 1]);
  return base.join(' ');
}
