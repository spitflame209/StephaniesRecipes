/**
 * Turn the text read from a photo or screenshot of a recipe into the app's
 * recipe format. Pure functions with no React Native imports, so they can be
 * tested with node.
 *
 * Text recognition gives us lines in reading order with no idea what they
 * mean, so this works from simple clues:
 *  - section headings ("Ingredients", "Directions", "Notes")
 *  - lines that start with an amount are ingredients
 *  - "Serves 4", "Prep time: 15 min" and friends fill in the numbers
 * When there are no headings it guesses line by line. The person always
 * reviews the result before it is saved.
 */
import { parseQuantity } from '../recipes/quantity.ts';
import { newId, type Ingredient, type Recipe } from '../recipes/types.ts';
import { normalizeUnit } from '../grocery/units.ts';

export type ScannedRecipe = Pick<
  Recipe,
  'title' | 'servings' | 'prepMinutes' | 'cookMinutes' | 'ingredients' | 'steps' | 'notes'
>;

// ---------------------------------------------------------------------------
// Amounts

const FRACTION_GLYPHS: Record<string, string> = {
  '½': '1/2', '⅓': '1/3', '⅔': '2/3', '¼': '1/4', '¾': '3/4',
  '⅛': '1/8', '⅜': '3/8', '⅝': '5/8', '⅞': '7/8', '⅕': '1/5', '⅙': '1/6',
};

/** Spell out fraction glyphs ("1½" -> "1 1/2") and the fraction slash. */
function expandFractions(text: string): string {
  let out = text.replace(/⁄/g, '/');
  for (const [glyph, ascii] of Object.entries(FRACTION_GLYPHS)) {
    out = out.replace(new RegExp(`(\\d)?${glyph}`, 'g'), (_m, d) => (d ? `${d} ${ascii}` : ascii));
  }
  return out;
}

// One number: "1 1/2", "3/4", "2.5", "2,5", "2"
const NUM = String.raw`(?:\d+\s+\d+\/\d+|\d+\/\d+|\d*[.,]\d+|\d+)`;
// An amount, possibly a range: "2-3", "2 to 3", "1/2 - 3/4"
const AMOUNT_RE = new RegExp(String.raw`^(${NUM})(?:\s*(?:-|–|—|to|or)\s*(${NUM}))?(?=\s|$|[a-zA-Z(])`, 'i');

// ---------------------------------------------------------------------------
// Units

/** Units the grocery code does not convert, but that are still units, not names. */
const COUNT_UNITS: Record<string, string> = {
  pinch: 'pinch', pinches: 'pinch',
  dash: 'dash', dashes: 'dash',
  clove: 'clove', cloves: 'clove',
  can: 'can', cans: 'can',
  jar: 'jar', jars: 'jar',
  bottle: 'bottle', bottles: 'bottle',
  package: 'package', packages: 'package', pkg: 'package', pkgs: 'package', packet: 'packet', packets: 'packet',
  box: 'box', boxes: 'box',
  bag: 'bag', bags: 'bag',
  stick: 'stick', sticks: 'stick',
  slice: 'slice', slices: 'slice',
  bunch: 'bunch', bunches: 'bunch',
  head: 'head', heads: 'head',
  sprig: 'sprig', sprigs: 'sprig',
  handful: 'handful', handfuls: 'handful',
  envelope: 'envelope', envelopes: 'envelope',
  container: 'container', containers: 'container',
  piece: 'piece', pieces: 'piece',
  quart: 'quart', drop: 'drop', drops: 'drop',
};

/** Words the grocery code knows ("cups", "Tbsp", "ounces"...). Matched case-insensitively except t/T. */
const MEASURE_WORDS = [
  'fluid ounces', 'fluid ounce', 'fl. oz.', 'fl. oz', 'fl oz',
  'teaspoons', 'teaspoon', 'tsps', 'tsp',
  'tablespoons', 'tablespoon', 'tbsps', 'tbsp', 'tbs', 'tbl',
  'cups', 'cup', 'c',
  'pints', 'pint', 'pt', 'quarts', 'qt', 'gallons', 'gallon', 'gal',
  'milliliters', 'milliliter', 'millilitres', 'millilitre', 'ml',
  'liters', 'liter', 'litres', 'litre', 'l',
  'ounces', 'ounce', 'oz', 'pounds', 'pound', 'lbs', 'lb',
  'kilograms', 'kilogram', 'kg', 'grams', 'gram', 'g',
];

/**
 * Read a unit at the start of `rest`. Returns the canonical unit and what is
 * left, or null when the text does not start with a unit.
 */
function takeUnit(rest: string): { unit: string; rest: string } | null {
  // "T" and "t" are tablespoon and teaspoon only when they stand alone.
  const single = rest.match(/^(T|t)\.?(?=\s|$)/);
  if (single) return { unit: single[1] === 'T' ? 'tbsp' : 'tsp', rest: rest.slice(single[0].length).trim() };

  const lower = rest.toLowerCase();
  for (const word of MEASURE_WORDS) {
    if (word === 'c' || word === 'l' || word === 'g') {
      // Single letters only count when followed by a space or dot ("2 c flour", not "2 garlic").
      if (!new RegExp(`^${word}\\.?(?=\\s|$)`).test(lower)) continue;
    } else if (!lower.startsWith(word) || /[a-z]/.test(lower.charAt(word.length))) {
      continue;
    }
    const after = rest.slice(word.length).replace(/^\./, '').trim();
    return { unit: normalizeUnit(word) ?? word, rest: after };
  }
  const m = lower.match(/^([a-z]+)\.?(?=\s|$)/);
  if (m && COUNT_UNITS[m[1]]) {
    return { unit: COUNT_UNITS[m[1]], rest: rest.slice(m[0].length).trim() };
  }
  return null;
}

// ---------------------------------------------------------------------------
// One ingredient line

/** Common text-recognition slips at the start of an ingredient line. */
function fixOcrAmount(line: string): string {
  return line
    // "l cup", "I cup", "| cup" -> "1 cup"
    .replace(/^[lI|](?=\s+(?:\d|[a-zA-Z]))/, '1')
    // "1/2cup" -> "1/2 cup"
    .replace(/^(\d[\d/.,\s]*?)([a-zA-Z])/, (_m, n: string, c: string) => `${n.trimEnd()} ${c}`);
}

/**
 * "1 1/2 cups all-purpose flour, sifted" ->
 * { quantity: 1.5, unit: 'cup', name: 'all-purpose flour', note: 'sifted' }
 */
export function parseIngredientLine(raw: string): Ingredient {
  let text = expandFractions(stripBullet(raw)).replace(/\s+/g, ' ').trim();
  text = fixOcrAmount(text);

  let quantity: number | null = null;
  const notes: string[] = [];

  const amount = text.match(AMOUNT_RE);
  if (amount) {
    const low = parseQuantity(amount[1]);
    const high = amount[2] ? parseQuantity(amount[2]) : null;
    // For a range, buy for the bigger amount and keep the range as a note.
    quantity = high ?? low;
    if (high !== null) notes.push(amount[0].trim());
    text = text.slice(amount[0].length).trim();
  }

  // "1 (14 oz) can tomatoes": the size in brackets is a note.
  const size = text.match(/^\(([^)]*)\)\s*/);
  if (size) {
    notes.push(size[1].trim());
    text = text.slice(size[0].length);
  }

  let unit: string | null = null;
  const u = takeUnit(text);
  if (u && (quantity !== null || u.unit === 'pinch' || u.unit === 'dash')) {
    unit = u.unit;
    text = u.rest.replace(/^of\s+/i, '');
    if (quantity === null) quantity = 1; // "pinch of salt"
  }

  // Trailing bits: "(about 2 cups)", ", finely chopped", "to taste", "optional"
  let name = text;
  const paren = name.match(/\s*\(([^)]*)\)\s*$/);
  if (paren) {
    notes.push(paren[1].trim());
    name = name.slice(0, paren.index).trim();
  }
  const comma = name.indexOf(',');
  if (comma > 0) {
    notes.push(name.slice(comma + 1).trim());
    name = name.slice(0, comma).trim();
  }
  const tail = name.match(/\s+(to taste|as needed|for serving|for garnish|optional)$/i);
  if (tail) {
    notes.push(tail[1].toLowerCase());
    name = name.slice(0, tail.index).trim();
  }

  const note = notes.filter((n) => n !== '').join(', ');
  return {
    id: newId(),
    quantity,
    unit,
    name: name.replace(/[.;]$/, '').trim(),
    ...(note ? { note } : {}),
  };
}

// ---------------------------------------------------------------------------
// Line helpers

const BULLET_RE = /^\s*(?:[•·●○◦▪▫■□▢☐✓✔\-*–—>]|\[\s?\])\s*/;

function stripBullet(line: string): string {
  return line.replace(BULLET_RE, '');
}

/** Starts with an amount ("2 eggs", "½ cup", "1-2 tbsp", "l cup" from bad OCR). */
function startsWithAmount(line: string): boolean {
  const t = fixOcrAmount(expandFractions(stripBullet(line)).trim());
  return AMOUNT_RE.test(t) && !STEP_NUMBER_RE.test(stripBullet(line).trim());
}

/** "1." "2)" "Step 3" "STEP 3:" at the start of a step. */
const STEP_NUMBER_RE = /^(?:step\s*)?(\d{1,2})\s*[.):]\s*|^step\s*(\d{1,2})\b\s*[:.-]?\s*/i;

function isBulleted(line: string): boolean {
  return BULLET_RE.test(line);
}

type Section = 'ingredients' | 'steps' | 'notes';

function headingOf(line: string): { section: Section; rest: string } | null {
  const t = line.trim().replace(/^[#*_\s]+/, '');
  const m = t.match(
    /^(ingredients?|what you(?:'|’)?ll need|you(?:'|’)?ll need|you will need|shopping list|instructions?|directions?|method|steps|preparation|how to make(?: it)?|notes?|tips?|cook(?:'|’)s notes?)\b\s*:?\s*/i,
  );
  if (!m) return null;
  const rest = t.slice(m[0].length).trim();
  // "Directions: Preheat the oven..." is a heading with text; but "Ingredients are cheap" is not a heading.
  if (rest && !/:/.test(m[0]) && line.trim().length > m[0].length + 2) return null;
  const word = m[1].toLowerCase();
  const section: Section = /ingredient|need|shopping/.test(word)
    ? 'ingredients'
    : /note|tip/.test(word)
      ? 'notes'
      : 'steps';
  return { section, rest };
}

// ---------------------------------------------------------------------------
// Servings and times

/** "1 hr 15 min", "1 hour", "45 minutes", "1h30m", "90 mins" -> minutes. */
export function parseDuration(text: string): number | null {
  const t = text.toLowerCase();
  let total = 0;
  let found = false;
  const h = t.match(/(\d+(?:[.,]\d+)?)\s*(?:h|hr|hrs|hour|hours)(?![a-z])/);
  if (h) {
    total += Number(h[1].replace(',', '.')) * 60;
    found = true;
  }
  const m = t.match(/(\d+)\s*(?:m|min|mins|minute|minutes)(?![a-z])/);
  if (m) {
    total += Number(m[1]);
    found = true;
  }
  if (!found) return null;
  return Math.round(total) || null;
}

const DURATION = String.raw`(\d[\d.,]*\s*(?:h|hr|hrs|hours?|m|min|mins|minutes?)\b(?:\s*(?:and\s*)?\d+\s*(?:m|min|mins|minutes?)\b)?)`;
const PREP_RE = new RegExp(String.raw`\bprep(?:aration)?(?:\s*time)?\s*:?\s*` + DURATION, 'i');
const COOK_RE = new RegExp(String.raw`\b(?:cook|cooking|bake|baking)(?:\s*time)?\s*:?\s*` + DURATION, 'i');
const TOTAL_RE = new RegExp(String.raw`\btotal(?:\s*time)?\s*:?\s*` + DURATION, 'i');
const SERVINGS_RE =
  /\b(?:serves|servings?|yields?|makes|portions?)\s*:?\s*(?:about\s*)?(\d+)|\b(\d+)\s*(?:-\s*\d+\s*)?(?:servings|portions|people)\b/i;

type Meta = { servings: number | null; prepMinutes: number | null; cookMinutes: number | null; totalMinutes: number | null };

/** Inside a list, only lines laid out like "Cook time: 20 min" or "Serves 4" count. */
const META_LINE_RE =
  /^(?:prep(?:aration)?|cook(?:ing)?|bak(?:e|ing)|total)(?:\s*time)?\s*:|^(?:prep|cook|bake|total)\s+time\b|^(?:serves|servings?|yields?|makes)\s*:?\s*\d+\s*(?:servings|people|portions)?$/i;

/** Read servings/times from a line. Returns true when the line was only metadata. */
function readMeta(line: string, meta: Meta, strict: boolean): boolean {
  if (strict && !META_LINE_RE.test(line)) return false;
  let used = false;
  const s = line.match(SERVINGS_RE);
  if (s && meta.servings === null) {
    meta.servings = Number(s[1] ?? s[2]) || null;
    used = true;
  }
  const p = line.match(PREP_RE);
  if (p && meta.prepMinutes === null) {
    meta.prepMinutes = parseDuration(p[1]);
    used = true;
  }
  const c = line.match(COOK_RE);
  if (c && meta.cookMinutes === null) {
    meta.cookMinutes = parseDuration(c[1]);
    used = true;
  }
  const tot = line.match(TOTAL_RE);
  if (tot && meta.totalMinutes === null) {
    meta.totalMinutes = parseDuration(tot[1]);
    used = true;
  }
  // Short lines made of metadata ("Prep 10 min | Cook 20 min | Serves 4") are dropped from the recipe.
  return used && line.length < 80;
}

// ---------------------------------------------------------------------------
// Whole recipe

function endsSentence(line: string): boolean {
  return /[.!?)]["”']?$/.test(line.trim());
}

/** Sub-headings inside a list, like "For the sauce:" or "Frosting". */
function isSubheading(line: string): boolean {
  const t = line.trim();
  return /^for (?:the )?[\w\s'-]{2,30}:?$/i.test(t) || (/:$/.test(t) && t.length < 40 && !startsWithAmount(t));
}

/** Looks like a cooking step rather than an ingredient. */
function looksLikeStep(line: string): boolean {
  const t = stripBullet(line).trim();
  if (STEP_NUMBER_RE.test(t)) return true;
  const words = t.split(/\s+/).length;
  return words >= 7 || (words >= 4 && endsSentence(t));
}

/** Lines that are screenshot clutter, not recipe text. */
function isJunk(line: string): boolean {
  const t = line.trim();
  return (
    t === '' ||
    /^\d{1,2}:\d{2}(?:\s?[ap]m)?$/i.test(t) || // phone clock
    /^\d{1,3}\s?%$/.test(t) || // battery
    /^(?:jump to recipe|print(?: recipe)?|pin(?: recipe)?|save|share|rate this recipe|advertisement|ad)$/i.test(t) ||
    /^(?:https?:\/\/|www\.)\S+$/i.test(t) ||
    /^[^\w½¼¾⅓⅔⅛]+$/.test(t) // only symbols
  );
}

export function parseRecipeText(input: string | string[]): ScannedRecipe {
  const lines = (Array.isArray(input) ? input.join('\n') : input)
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter((l) => !isJunk(l));

  const meta: Meta = { servings: null, prepMinutes: null, cookMinutes: null, totalMinutes: null };
  const before: string[] = []; // lines before any heading
  const ingredientLines: string[] = [];
  const stepLines: string[] = [];
  const noteLines: string[] = [];
  let section: Section | null = null;
  const sawHeading = { ingredients: false, steps: false };

  for (const line of lines) {
    const heading = headingOf(line);
    if (heading) {
      section = heading.section;
      if (section !== 'notes') sawHeading[section] = true;
      if (heading.rest) (section === 'ingredients' ? ingredientLines : section === 'steps' ? stepLines : noteLines).push(heading.rest);
      continue;
    }
    if (readMeta(line, meta, section !== null)) continue;
    if (section === 'ingredients') {
      // A long sentence under "Ingredients" with no Directions heading is probably a step.
      if (!sawHeading.steps && looksLikeStep(line) && !startsWithAmount(line)) {
        stepLines.push(line);
        section = 'steps';
      } else {
        ingredientLines.push(line);
      }
    } else if (section === 'steps') stepLines.push(line);
    else if (section === 'notes') noteLines.push(line);
    else before.push(line);
  }

  // Title: the first line before the ingredients that reads like a name.
  let title = '';
  const titleIndex = before.findIndex(
    (l) => !startsWithAmount(l) && !isBulleted(l) && l.length <= 70 && /[a-zA-Z]/.test(l) && !looksLikeStep(l),
  );
  const leftovers: string[] = [];
  if (titleIndex !== -1) {
    title = tidyTitle(before[titleIndex]);
    leftovers.push(...before.slice(titleIndex + 1));
  } else {
    leftovers.push(...before);
  }

  // Without headings, sort the remaining lines by how they look.
  if (!sawHeading.ingredients) {
    const intro: string[] = [];
    for (const line of leftovers) {
      if (startsWithAmount(line) && !looksLikeStep(line)) ingredientLines.push(line);
      else if (ingredientLines.length > 0 || looksLikeStep(line) || stepLines.length > 0) stepLines.push(line);
      else intro.push(line);
    }
    // A short description under the title goes in notes.
    noteLines.unshift(...intro);
  } else {
    noteLines.unshift(...leftovers);
  }

  return {
    title,
    servings: meta.servings,
    prepMinutes: meta.prepMinutes,
    cookMinutes:
      meta.cookMinutes ??
      (meta.totalMinutes !== null ? Math.max(meta.totalMinutes - (meta.prepMinutes ?? 0), 0) || null : null),
    ingredients: buildIngredients(ingredientLines),
    steps: buildSteps(stepLines),
    notes: noteLines.join(' ').trim(),
  };
}

function tidyTitle(line: string): string {
  const t = line.replace(/^[#*_\s]+|[#*_\s]+$/g, '').trim();
  // ALL CAPS titles read better in title case.
  if (t === t.toUpperCase() && /[A-Z]{3}/.test(t)) {
    return t.toLowerCase().replace(/(^|[\s-])([a-z])/g, (_m, s, c) => s + c.toUpperCase());
  }
  return t;
}

/** Join lines that text recognition split in the middle of an ingredient. */
function buildIngredients(lines: string[]): Ingredient[] {
  const merged: string[] = [];
  for (const line of lines) {
    if (isSubheading(line)) continue;
    const prev = merged[merged.length - 1];
    const continues =
      prev !== undefined &&
      !startsWithAmount(line) &&
      !isBulleted(line) &&
      (/^[a-z(]/.test(line) || /[,(-]$/.test(prev) || (prev.match(/\(/g)?.length ?? 0) > (prev.match(/\)/g)?.length ?? 0));
    if (continues) merged[merged.length - 1] = `${prev} ${line}`;
    else merged.push(line);
  }
  return merged.map(parseIngredientLine).filter((i) => i.name !== '');
}

/** Split into steps by their numbers, or by sentences that end a line. */
function buildSteps(lines: string[]): string[] {
  const numbered = lines.filter((l) => STEP_NUMBER_RE.test(stripBullet(l))).length >= 2;
  const steps: string[] = [];
  let current = '';
  const flush = () => {
    const s = current.trim();
    if (s) steps.push(s);
    current = '';
  };
  for (const raw of lines) {
    const line = stripBullet(raw);
    if (isSubheading(line) && !numbered) continue;
    const num = line.match(STEP_NUMBER_RE);
    if (numbered) {
      if (num) {
        flush();
        current = line.slice(num[0].length);
      } else {
        current = current ? `${current} ${line}` : line;
      }
    } else {
      const startsNew = isBulleted(raw) || (current !== '' && endsSentence(current));
      if (startsNew) flush();
      current = current ? `${current} ${line}` : line.replace(STEP_NUMBER_RE, '');
    }
  }
  flush();
  // Rejoin words hyphenated across lines ("pre- heat" -> "preheat").
  return steps.map((s) => s.replace(/(\w)- (\w)/g, '$1$2'));
}
