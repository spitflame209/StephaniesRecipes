/// <reference types="node" />
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { formatIngredient, formatQuantity, parseQuantity } from './quantity.ts';

test('parseQuantity reads common ways of writing amounts', () => {
  assert.equal(parseQuantity('2'), 2);
  assert.equal(parseQuantity('2.5'), 2.5);
  assert.equal(parseQuantity('.5'), 0.5);
  assert.equal(parseQuantity('3/4'), 0.75);
  assert.equal(parseQuantity('1 1/2'), 1.5);
  assert.equal(parseQuantity('½'), 0.5);
  assert.equal(parseQuantity('1½'), 1.5);
  assert.equal(parseQuantity(''), null);
  assert.equal(parseQuantity('a pinch'), null);
  assert.equal(parseQuantity('1/0'), null);
});

test('formatQuantity shows kitchen-friendly fractions', () => {
  assert.equal(formatQuantity(null), '');
  assert.equal(formatQuantity(2), '2');
  assert.equal(formatQuantity(1.5), '1 1/2');
  assert.equal(formatQuantity(1 / 3), '1/3');
  assert.equal(formatQuantity(0.75), '3/4');
  assert.equal(formatQuantity(2.2), '2.2');
});

test('formatIngredient builds one readable line', () => {
  assert.equal(
    formatIngredient({ quantity: 1.5, unit: 'cup', name: 'flour', note: 'sifted' }),
    '1 1/2 cup flour, sifted',
  );
  assert.equal(formatIngredient({ quantity: 2, unit: null, name: 'eggs' }), '2 eggs');
  assert.equal(formatIngredient({ quantity: null, unit: null, name: 'salt' }), 'salt');
});
