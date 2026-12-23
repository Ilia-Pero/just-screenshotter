import assert from 'node:assert/strict';
import { test } from 'node:test';
import { point } from './fakes.ts';

test('a point a little below goes to the horizontal line', () => {
  assert.equal(Math.round(point(110, 15).straight(point(10, 10)).y), 10);
});

test('a point near the diagonal goes to it', () => {
  const near = point(100, 90).straight(point(0, 0));
  assert.equal(Math.round(near.x), Math.round(near.y));
});

test('a point stays if it is the same as the other', () => {
  assert.equal(point(10, 10).straight(point(10, 10)).x, 10);
});
