/// <reference types="node" />
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { asBought, buildGroceryList, checkOff, formatItem, rebuildKeepingChecks, sortForShopping, toggleChecked } from './buildGroceryList.ts';
import { convert, normalizeUnit } from './units.ts';
import { normalizeName } from './names.ts';
import type { Recipe } from './types.ts';
import { type MealPlan, nextWeekDates } from '../plan/mealPlan.ts';


// Small jest-style matcher on top of node:assert, to keep the cases readable.
const expect = (a: any) => ({
  toBe: (b: unknown) => assert.strictEqual(a, b),
  toBeNull: () => assert.strictEqual(a, null),
  toEqual: (b: unknown) => assert.deepStrictEqual(a, b),
  toBeCloseTo: (b: number, digits = 2) => assert.ok(Math.abs(a - b) < 10 ** -digits / 2, `${a} is not close to ${b}`),
  toHaveLength: (n: number) => assert.strictEqual(a.length, n),
  toMatchObject: (o: Record<string, unknown>) => {
    assert.ok(a, 'expected an object, got undefined');
    for (const k in o) assert.deepStrictEqual(a[k], o[k], `${k} in ${JSON.stringify(a)}`);
  },
});

const pancakes: Recipe = {
  id: 'pancakes',
  title: 'Pancakes',
  servings: 4,
  ingredients: [
    { quantity: 1, unit: 'cup', name: 'Milk' },
    { quantity: 2, unit: null, name: 'large eggs' },
    { quantity: 1.5, unit: 'cups', name: 'all-purpose flour' },
    { quantity: 2, unit: 'Tbsp', name: 'butter, melted' },
    { quantity: null, unit: null, name: 'salt' },
  ],
};

const quiche: Recipe = {
  id: 'quiche',
  title: 'Quiche',
  servings: 6,
  ingredients: [
    { quantity: 4, unit: 'tbsp', name: 'milk' },
    { quantity: 4, unit: null, name: 'Eggs' },
    { quantity: 8, unit: 'oz', name: 'cheddar cheese' },
    { quantity: 0.5, unit: 'stick', name: 'butter' },
  ],
};

const tacos: Recipe = {
  id: 'tacos',
  title: 'Tacos',
  servings: 4,
  ingredients: [
    { quantity: 1, unit: 'lb', name: 'ground beef' },
    { quantity: 2, unit: 'cups', name: 'cheddar cheese' },
    { quantity: 8, unit: 'oz', name: 'ground beef' },
  ],
};

const plan = (entries: Array<[string, number?]>): MealPlan => ({
  weekStart: '2026-11-29',
  entries: entries.map(([recipeId, servings], i) => ({ id: String(i), date: '2026-11-29', slot: 'dinner', recipeId, servings })),
});

const find = (items: ReturnType<typeof buildGroceryList>, name: string, unit?: string | null) =>
  items.find((i) => i.name === name && (unit === undefined || i.unit === unit));

describe('units', () => {
  it('normalizes aliases', () => {
    expect(normalizeUnit('Tablespoons')).toBe('tbsp');
    expect(normalizeUnit('T')).toBe('tbsp');
    expect(normalizeUnit('t')).toBe('tsp');
    expect(normalizeUnit('lbs.')).toBe('lb');
    expect(normalizeUnit('  ')).toBeNull();
  });
  it('converts within a family and refuses across', () => {
    expect(convert(1, 'cup', 'tbsp')).toBeCloseTo(16, 3);
    expect(convert(1, 'lb', 'oz')).toBeCloseTo(16, 3);
    expect(convert(1, 'cup', 'oz')).toBeNull();
  });
});

describe('names', () => {
  it('merges plurals and drops prep words', () => {
    expect(normalizeName('Large Eggs')).toBe('egg');
    expect(normalizeName('butter, melted')).toBe('butter');
    expect(normalizeName('Tomatoes (diced)')).toBe('tomato');
    expect(normalizeName('brown sugar')).toBe('brown sugar');
  });
});

describe('buildGroceryList', () => {
  it('merges matching ingredients across recipes with unit conversion', () => {
    const items = buildGroceryList(plan([['pancakes'], ['quiche']]), [pancakes, quiche]);
    // 1 cup + 4 tbsp = 1 1/4 cup
    expect(find(items, 'milk')).toMatchObject({ quantity: 1.25, unit: 'cup' });
    expect(find(items, 'egg')).toMatchObject({ quantity: 6, unit: null });
    expect(find(items, 'egg')!.recipeIds.sort()).toEqual(['pancakes', 'quiche']);
    expect(find(items, 'salt')).toMatchObject({ quantity: null });
  });

  it('sums weights into the friendliest unit', () => {
    const items = buildGroceryList(plan([['tacos']]), [tacos]);
    expect(find(items, 'ground beef')).toMatchObject({ quantity: 1.5, unit: 'lb' });
  });

  it('keeps volume and weight of the same item separate, with a note', () => {
    const items = buildGroceryList(plan([['quiche'], ['tacos']]), [quiche, tacos]);
    const cheese = items.filter((i) => i.name === 'cheddar cheese');
    expect(cheese).toHaveLength(2);
    expect(cheese.every((c) => c.note)).toBe(true);
  });

  it('keeps unknown units like "stick" as their own line', () => {
    const items = buildGroceryList(plan([['pancakes'], ['quiche']]), [pancakes, quiche]);
    expect(find(items, 'butter', 'stick')).toMatchObject({ quantity: 0.5 });
    expect(find(items, 'butter', 'tbsp')).toMatchObject({ quantity: 2 });
  });

  it('scales by planned servings and counts the same recipe twice', () => {
    const items = buildGroceryList(plan([['pancakes', 8], ['pancakes']]), [pancakes]);
    expect(find(items, 'egg')).toMatchObject({ quantity: 6 });
    expect(find(items, 'milk')).toMatchObject({ quantity: 3, unit: 'cup' });
  });
});

describe('check-off', () => {
  it('toggles, sorts checked to the bottom, and survives a rebuild', () => {
    const items = buildGroceryList(plan([['pancakes']]), [pancakes]);
    const eggId = find(items, 'egg')!.id;
    const checked = toggleChecked(items, eggId);
    expect(find(checked, 'egg')!.checked).toBe(true);
    expect(sortForShopping(checked).at(-1)!.name).toBe('egg');

    const rebuilt = rebuildKeepingChecks(checked, buildGroceryList(plan([['pancakes'], ['quiche']]), [pancakes, quiche]));
    expect(find(rebuilt, 'egg')!.checked).toBe(true);
    expect(find(rebuilt, 'milk')!.checked).toBe(false);
  });
});

describe('formatItem', () => {
  it('shows fractions', () => {
    expect(formatItem({ id: 'x', name: 'milk', quantity: 1.25, unit: 'cup', checked: false, recipeIds: [] })).toBe('1 1/4 cups milk');
    expect(formatItem({ id: 'y', name: 'egg', quantity: 6, unit: null, checked: false, recipeIds: [] })).toBe('6 eggs');
  });
});

describe('nextWeekDates', () => {
  it('starts on the coming Sunday', () => {
    // 2026-11-29 is a Sunday, so "next week" starts 2026-12-06
    expect(nextWeekDates(new Date(2026, 10, 29))[0]).toBe('2026-12-06');
    expect(nextWeekDates(new Date(2026, 11, 2))).toEqual(['2026-12-06', '2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12']);
  });
});

describe('bought amounts', () => {
  const eggs = { id: 'egg|count', name: 'egg', quantity: 4, unit: null, checked: false, recipeIds: ['pancakes'] };

  it('checkOff records the amount bought and asBought uses it', () => {
    const [item] = checkOff([eggs], 'egg|count', 12);
    expect(item).toMatchObject({ checked: true, bought: 12, quantity: 4 });
    expect(asBought(item).quantity).toBe(12);
  });

  it('keeps the bought amount when the list is rebuilt', () => {
    const before = checkOff([eggs], 'egg|count', 12);
    const [after] = rebuildKeepingChecks(before, [{ ...eggs, quantity: 6 }]);
    expect(after).toMatchObject({ checked: true, bought: 12, quantity: 6 });
  });

  it('unchecking forgets the bought amount', () => {
    const [item] = toggleChecked(checkOff([eggs], 'egg|count', 12), 'egg|count');
    expect(item.checked).toBe(false);
    expect(item.bought).toBe(undefined);
  });

  it('checkOff with no amount just checks the item', () => {
    const [item] = checkOff([eggs], 'egg|count', null);
    expect(item.checked).toBe(true);
    expect(item.bought).toBe(undefined);
    expect(asBought(item).quantity).toBe(4);
  });
});
