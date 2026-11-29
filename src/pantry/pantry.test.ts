/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { Recipe } from '../recipes/types.ts';
import type { GroceryItem } from '../grocery/types.ts';
import { addToPantry, cookRecipe, removeFromPantry } from './pantry.ts';
import { normalizeName } from './normalize.ts';
import { subtractPantry } from './subtractPantry.ts';
import { suggestRecipes } from './suggestRecipes.ts';
import type { PantryItem } from './types.ts';

const recipe = (id: string, title: string, ings: [number | null, string | null, string][]): Recipe => ({
  id, title, servings: null, prepMinutes: null, cookMinutes: null, steps: [], notes: '', createdAt: '', updatedAt: '',
  ingredients: ings.map(([quantity, unit, name], i) => ({ id: `${id}-${i}`, quantity, unit, name })),
});
const g = (name: string, quantity: number | null, unit: string | null): GroceryItem => ({ id: name, name, quantity, unit, checked: false, recipeIds: [] });
const p = (name: string, quantity: number | null, unit: string | null): PantryItem => ({ id: name, name, quantity, unit, updatedAt: '' });

test('normalizeName', () => {
  assert.equal(normalizeName('2 Large Eggs, beaten'), 'egg');
  assert.equal(normalizeName('Fresh Tomatoes (diced)'), 'tomato');
  assert.equal(normalizeName('Blueberries'), 'blueberry');
  assert.equal(normalizeName('Swiss cheese'), 'swiss cheese');
});

test('addToPantry merges compatible units', () => {
  let pantry = addToPantry([], { name: 'Flour', quantity: 1, unit: 'cups' });
  pantry = addToPantry(pantry, { name: 'flour', quantity: 16, unit: 'tbsp' });
  assert.equal(pantry.length, 1);
  assert.equal(pantry[0].quantity, 2);
  assert.equal(pantry[0].unit, 'cup');
});

test('addToPantry replaces on incompatible units', () => {
  let pantry = addToPantry([], { name: 'onion', quantity: 2, unit: null });
  pantry = addToPantry(pantry, { name: 'onions', quantity: 1, unit: 'lb' });
  assert.deepEqual([pantry[0].quantity, pantry[0].unit], [1, 'lb']);
  assert.equal(removeFromPantry(pantry, pantry[0].id).length, 0);
});

test('subtractPantry drops covered, reduces partial, keeps missing', () => {
  const list = [g('flour', 3, 'cup'), g('egg', 2, null), g('milk', 1, 'cup'), g('butter', 8, 'tbsp')];
  const pantry = [p('flour', 1, 'cup'), p('egg', 12, null), p('butter', null, null)];
  const out = subtractPantry(list, pantry);
  assert.deepEqual(out.map((i) => [i.name, i.quantity, i.unit]), [['flour', 2, 'cup'], ['milk', 1, 'cup']]);
  assert.equal(list[0].quantity, 3, 'input not mutated');
});

test('subtractPantry converts units', () => {
  const out = subtractPantry([g('sugar', 1, 'cup')], [p('sugar', 8, 'tbsp')]);
  assert.equal(out[0].quantity, 0.5);
});

test('suggestRecipes ranks makeable first, ignores staples, hides far-off recipes', () => {
  const pancakes = recipe('r1', 'Pancakes', [[2, 'cups', 'flour'], [2, null, 'eggs'], [1, 'cup', 'milk'], [1, 'tsp', 'salt']]);
  const omelet = recipe('r2', 'Omelet', [[3, null, 'eggs'], [null, null, 'pepper'], [0.5, 'cup', 'shredded cheese']]);
  const lasagna = recipe('r3', 'Lasagna', [[1, 'lb', 'beef'], [1, null, 'noodles'], [2, 'cups', 'ricotta'], [1, 'jar', 'sauce']]);
  const pantry = [p('flour', 5, 'cup'), p('egg', 6, null), p('milk', 0.5, 'cup'), p('cheese', null, null)];
  const s = suggestRecipes([pancakes, omelet, lasagna], pantry);
  assert.deepEqual(s.map((x) => x.recipe.title), ['Omelet', 'Pancakes']);
  assert.equal(s[0].canMake, true);
  assert.deepEqual(s[1].missing, [{ name: 'milk', quantity: 0.5, unit: 'cup' }]);
});

test('cookRecipe subtracts and removes empties', () => {
  const pantry = [p('egg', 2, null), p('flour', 3, 'cup'), p('butter', null, null)];
  const after = cookRecipe(pantry, recipe('r', 'x', [[2, null, 'eggs'], [8, 'tbsp', 'flour'], [1, 'tbsp', 'butter']]));
  assert.deepEqual(after.map((i) => [i.name, i.quantity]), [['flour', 2.5], ['butter', null]]);
});
