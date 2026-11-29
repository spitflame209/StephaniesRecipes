/**
 * Turn what people type ("1 1/2", "3/4", "2.5", "½") into numbers and back.
 */

const UNICODE_FRACTIONS: Record<string, string> = {
  '½': '1/2',
  '⅓': '1/3',
  '⅔': '2/3',
  '¼': '1/4',
  '¾': '3/4',
  '⅛': '1/8',
  '⅜': '3/8',
  '⅝': '5/8',
  '⅞': '7/8',
};

/** Returns null for blank or unreadable input. */
export function parseQuantity(input: string): number | null {
  let text = input.trim();
  for (const [glyph, ascii] of Object.entries(UNICODE_FRACTIONS)) {
    text = text.replace(glyph, ` ${ascii}`);
  }
  text = text.trim().replace(/\s+/g, ' ');
  if (text === '') return null;

  // "1 1/2"
  let m = text.match(/^(\d+) (\d+)\/(\d+)$/);
  if (m) {
    const den = Number(m[3]);
    return den === 0 ? null : Number(m[1]) + Number(m[2]) / den;
  }
  // "3/4"
  m = text.match(/^(\d+)\/(\d+)$/);
  if (m) {
    const den = Number(m[2]);
    return den === 0 ? null : Number(m[1]) / den;
  }
  // "2", "2.5", ".5", "2,5"
  m = text.match(/^(\d*[.,]?\d+)$/);
  if (m) return Number(m[1].replace(',', '.'));

  return null;
}

const NICE_FRACTIONS: [number, string][] = [
  [1 / 8, '1/8'],
  [1 / 4, '1/4'],
  [1 / 3, '1/3'],
  [3 / 8, '3/8'],
  [1 / 2, '1/2'],
  [5 / 8, '5/8'],
  [2 / 3, '2/3'],
  [3 / 4, '3/4'],
  [7 / 8, '7/8'],
];

/** 1.5 -> "1 1/2", 0.333 -> "1/3", 2.2 -> "2.2". */
export function formatQuantity(value: number | null): string {
  if (value === null || !Number.isFinite(value)) return '';
  const whole = Math.floor(value);
  const rest = value - whole;
  if (rest < 0.01) return String(whole);
  if (rest > 0.99) return String(whole + 1);
  const match = NICE_FRACTIONS.find(([f]) => Math.abs(f - rest) < 0.01);
  if (match) return whole === 0 ? match[1] : `${whole} ${match[1]}`;
  return String(Math.round(value * 100) / 100);
}

/** "1 1/2 cup flour, sifted" style one-line display. */
export function formatIngredient(ing: {
  quantity: number | null;
  unit: string | null;
  name: string;
  note?: string;
}): string {
  const parts = [formatQuantity(ing.quantity), ing.unit ?? '', ing.name].filter(
    (p) => p.trim() !== '',
  );
  const line = parts.join(' ');
  return ing.note ? `${line}, ${ing.note}` : line;
}
