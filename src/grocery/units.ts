// Unit normalization and conversion. US kitchen units plus metric.
// Volume base = milliliters, weight base = grams.

export type UnitFamily = 'volume' | 'weight' | 'count';

interface UnitDef {
  family: UnitFamily;
  toBase: number; // multiply a quantity in this unit by toBase to get base units
}

const UNITS: Record<string, UnitDef> = {
  // volume (ml)
  tsp: { family: 'volume', toBase: 4.92892 },
  tbsp: { family: 'volume', toBase: 14.7868 },
  'fl oz': { family: 'volume', toBase: 29.5735 },
  cup: { family: 'volume', toBase: 236.588 },
  pint: { family: 'volume', toBase: 473.176 },
  quart: { family: 'volume', toBase: 946.353 },
  gallon: { family: 'volume', toBase: 3785.41 },
  ml: { family: 'volume', toBase: 1 },
  l: { family: 'volume', toBase: 1000 },
  // weight (g)
  oz: { family: 'weight', toBase: 28.3495 },
  lb: { family: 'weight', toBase: 453.592 },
  g: { family: 'weight', toBase: 1 },
  kg: { family: 'weight', toBase: 1000 },
};

const ALIASES: Record<string, string> = {
  t: 'tsp', tsp: 'tsp', tsps: 'tsp', teaspoon: 'tsp', teaspoons: 'tsp',
  T: 'tbsp', tbsp: 'tbsp', tbsps: 'tbsp', tbs: 'tbsp', tbl: 'tbsp', tablespoon: 'tbsp', tablespoons: 'tbsp',
  c: 'cup', cup: 'cup', cups: 'cup',
  'fl oz': 'fl oz', 'fl. oz': 'fl oz', 'fl. oz.': 'fl oz', 'fluid ounce': 'fl oz', 'fluid ounces': 'fl oz',
  pt: 'pint', pint: 'pint', pints: 'pint',
  qt: 'quart', quart: 'quart', quarts: 'quart',
  gal: 'gallon', gallon: 'gallon', gallons: 'gallon',
  ml: 'ml', milliliter: 'ml', milliliters: 'ml', millilitre: 'ml', millilitres: 'ml',
  l: 'l', liter: 'l', liters: 'l', litre: 'l', litres: 'l',
  oz: 'oz', ounce: 'oz', ounces: 'oz',
  lb: 'lb', lbs: 'lb', pound: 'lb', pounds: 'lb',
  g: 'g', gram: 'g', grams: 'g',
  kg: 'kg', kilogram: 'kg', kilograms: 'kg',
};

/** Returns the canonical unit, the trimmed lowercase raw unit if unknown, or null. */
export function normalizeUnit(raw: string | null | undefined): string | null {
  if (raw == null) return null;
  const trimmed = raw.trim().replace(/\.$/, '');
  if (!trimmed) return null;
  // "T" (capital) is tablespoon, "t" is teaspoon: check case-sensitively first
  if (ALIASES[trimmed] && (trimmed === 'T' || trimmed === 't')) return ALIASES[trimmed];
  const lower = trimmed.toLowerCase();
  return ALIASES[lower] ?? lower;
}

export function unitFamily(unit: string | null): UnitFamily | null {
  if (unit == null) return 'count';
  return UNITS[unit]?.family ?? null; // null = unknown unit like "clove", "can"
}

/** Convert between canonical units. Returns null if not convertible. */
export function convert(qty: number, from: string | null, to: string | null): number | null {
  if (from === to) return qty;
  if (from == null || to == null) return null;
  const a = UNITS[from];
  const b = UNITS[to];
  if (!a || !b || a.family !== b.family) return null;
  return (qty * a.toBase) / b.toBase;
}

// Display ladders: pick the largest unit where the amount is >= the threshold.
// GUESS: US units for display since the user is in the US.
const VOLUME_LADDER: Array<[string, number]> = [
  ['gallon', 1], ['quart', 1], ['cup', 0.25], ['tbsp', 1], ['tsp', 0],
];
const WEIGHT_LADDER: Array<[string, number]> = [['lb', 1], ['oz', 0]];

/** Express a base-unit amount in a friendly unit. */
export function bestUnit(baseQty: number, family: 'volume' | 'weight', preferMetric = false): { quantity: number; unit: string } {
  if (preferMetric) {
    const [big, small] = family === 'volume' ? ['l', 'ml'] : ['kg', 'g'];
    return baseQty >= 1000 ? { quantity: baseQty / 1000, unit: big } : { quantity: baseQty, unit: small };
  }
  const ladder = family === 'volume' ? VOLUME_LADDER : WEIGHT_LADDER;
  for (const [unit, min] of ladder) {
    const q = baseQty / UNITS[unit].toBase;
    if (q >= min) return { quantity: q, unit };
  }
  const last = ladder[ladder.length - 1][0];
  return { quantity: baseQty / UNITS[last].toBase, unit: last };
}

export function toBase(qty: number, unit: string): number | null {
  const def = UNITS[unit];
  return def ? qty * def.toBase : null;
}

export function isMetric(unit: string | null): boolean {
  return unit === 'ml' || unit === 'l' || unit === 'g' || unit === 'kg';
}

/** Round to a shopping-friendly number: nearest 1/4 for small amounts, 2 decimals otherwise. */
export function roundQty(q: number): number {
  if (q < 10) return Math.round(q * 4) / 4 || Math.round(q * 100) / 100;
  return Math.round(q * 10) / 10;
}
