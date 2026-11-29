/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseDuration, parseIngredientLine, parseRecipeText } from './parseRecipeText.ts';

const ing = (line: string) => {
  const { id: _id, ...rest } = parseIngredientLine(line);
  return rest;
};

test('ingredient lines: amount, unit, name, note', () => {
  assert.deepEqual(ing('1 1/2 cups all-purpose flour, sifted'), {
    quantity: 1.5, unit: 'cup', name: 'all-purpose flour', note: 'sifted',
  });
  assert.deepEqual(ing('2 large eggs'), { quantity: 2, unit: null, name: 'large eggs' });
  assert.deepEqual(ing('½ tsp salt'), { quantity: 0.5, unit: 'tsp', name: 'salt' });
  assert.deepEqual(ing('1½ Tbsp. olive oil'), { quantity: 1.5, unit: 'tbsp', name: 'olive oil' });
  assert.deepEqual(ing('2 T butter'), { quantity: 2, unit: 'tbsp', name: 'butter' });
  assert.deepEqual(ing('1 t vanilla'), { quantity: 1, unit: 'tsp', name: 'vanilla' });
  assert.deepEqual(ing('3 cloves garlic, minced'), { quantity: 3, unit: 'clove', name: 'garlic', note: 'minced' });
  assert.deepEqual(ing('1 (14.5 oz) can diced tomatoes'), {
    quantity: 1, unit: 'can', name: 'diced tomatoes', note: '14.5 oz',
  });
  assert.deepEqual(ing('2-3 cups chicken broth'), { quantity: 3, unit: 'cup', name: 'chicken broth', note: '2-3' });
  assert.deepEqual(ing('1 lb ground beef'), { quantity: 1, unit: 'lb', name: 'ground beef' });
  assert.deepEqual(ing('200g sugar'), { quantity: 200, unit: 'g', name: 'sugar' });
  assert.deepEqual(ing('Salt and pepper to taste'), { quantity: null, unit: null, name: 'Salt and pepper', note: 'to taste' });
  assert.deepEqual(ing('pinch of nutmeg'), { quantity: 1, unit: 'pinch', name: 'nutmeg' });
  assert.deepEqual(ing('• 1 cup milk (whole or 2%)'), { quantity: 1, unit: 'cup', name: 'milk', note: 'whole or 2%' });
  assert.deepEqual(ing('▢ 2 cups shredded cheddar'), { quantity: 2, unit: 'cup', name: 'shredded cheddar' });
});

test('ingredient lines: common text-recognition slips', () => {
  assert.deepEqual(ing('l cup sugar'), { quantity: 1, unit: 'cup', name: 'sugar' });
  assert.deepEqual(ing('1/2cup water'), { quantity: 0.5, unit: 'cup', name: 'water' });
  // "2 garlic" must not read the g as grams, "2 cans" is not "2 c"
  assert.deepEqual(ing('2 garlic bulbs'), { quantity: 2, unit: null, name: 'garlic bulbs' });
  assert.deepEqual(ing('2 cans black beans'), { quantity: 2, unit: 'can', name: 'black beans' });
});

test('durations', () => {
  assert.equal(parseDuration('15 mins'), 15);
  assert.equal(parseDuration('1 hr 15 min'), 75);
  assert.equal(parseDuration('1 hour'), 60);
  assert.equal(parseDuration('1h30m'), 90);
  assert.equal(parseDuration('soon'), null);
});

test('a recipe card with headings', () => {
  const text = `9:41
Grandma's Chili
Prep Time: 15 minutes   Cook Time: 1 hr
Servings: 6
Ingredients
1 lb ground beef
1 onion, chopped
2 (15 oz) cans kidney beans,
drained and rinsed
2 tbsp chili powder
Salt to taste
Instructions
1. Brown the beef and onion in a large pot over
medium heat, about 8 minutes.
2. Stir in the beans and chili powder. Simmer for
45 minutes.
3. Season with salt and serve.
Notes
Even better the next day.`;
  const r = parseRecipeText(text);
  assert.equal(r.title, "Grandma's Chili");
  assert.equal(r.servings, 6);
  assert.equal(r.prepMinutes, 15);
  assert.equal(r.cookMinutes, 60);
  assert.equal(r.ingredients.length, 5);
  assert.deepEqual(
    r.ingredients.map((i) => [i.quantity, i.unit, i.name, i.note]),
    [
      [1, 'lb', 'ground beef', undefined],
      [1, null, 'onion', 'chopped'],
      [2, 'can', 'kidney beans', '15 oz, drained and rinsed'],
      [2, 'tbsp', 'chili powder', undefined],
      [null, null, 'Salt', 'to taste'],
    ],
  );
  assert.deepEqual(r.steps, [
    'Brown the beef and onion in a large pot over medium heat, about 8 minutes.',
    'Stir in the beans and chili powder. Simmer for 45 minutes.',
    'Season with salt and serve.',
  ]);
  assert.equal(r.notes, 'Even better the next day.');
});

test('a screenshot with no headings', () => {
  const lines = [
    'EASY PANCAKES',
    'Makes 8 pancakes',
    '1 cup flour',
    '2 tbsp sugar',
    '2 tsp baking powder',
    '1 cup milk',
    '1 egg',
    'Whisk the dry ingredients together in a bowl.',
    'Add the milk and egg and stir until just',
    'combined.',
    'Cook on a hot griddle until bubbles form, then flip.',
  ];
  const r = parseRecipeText(lines);
  assert.equal(r.title, 'Easy Pancakes');
  assert.equal(r.servings, 8);
  assert.equal(r.ingredients.length, 5);
  assert.deepEqual(r.steps, [
    'Whisk the dry ingredients together in a bowl.',
    'Add the milk and egg and stir until just combined.',
    'Cook on a hot griddle until bubbles form, then flip.',
  ]);
});

test('a time inside a step is not taken as the cook time', () => {
  const r = parseRecipeText(`Cookies
Ingredients
1 cup butter
2 cups flour
Directions
Mix everything.
Bake 12 minutes.`);
  assert.equal(r.cookMinutes, null);
  assert.deepEqual(r.steps, ['Mix everything.', 'Bake 12 minutes.']);
});

test('sub-headings in the ingredient list are skipped', () => {
  const r = parseRecipeText(`Cake
Ingredients
For the cake:
2 cups flour
Frosting:
1 cup powdered sugar
Directions
Bake. Frost.`);
  assert.deepEqual(r.ingredients.map((i) => i.name), ['flour', 'powdered sugar']);
});

test('Android hands back blocks with several lines each', () => {
  const r = parseRecipeText(['Toast\nIngredients', '2 slices bread\n1 tbsp butter', 'Directions\nToast the bread. Butter it.']);
  assert.equal(r.title, 'Toast');
  assert.equal(r.ingredients.length, 2);
  assert.equal(r.ingredients[0].unit, 'slice');
  assert.deepEqual(r.steps, ['Toast the bread. Butter it.']);
});
