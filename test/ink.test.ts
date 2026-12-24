import assert from 'node:assert/strict';
import { test } from 'node:test';
import { PALETTE } from '../src/colors.ts';
import { Ink } from '../src/ink.ts';

test('figures on yellow are dark', () => {
  assert.equal(new Ink('#f5d000', 1, 1).opposite(), '#111111');
});

test('figures on red are white', () => {
  assert.equal(new Ink('#e5332a', 1, 1).opposite(), '#ffffff');
});

test('figures are never of the colour of the palette they stand on', () => {
  assert.equal(
    PALETTE.some((color) => new Ink(color.value, 1, 1).opposite() === color.value),
    false,
  );
});

test('letters do not become smaller than the least size', () => {
  assert.equal(new Ink('#000000', 18, 1, 8).thick(2).times(1), 8);
});

test('the least size stays when the colour changes', () => {
  assert.equal(new Ink('#000000', 18, 1, 8).dyed('#ffffff').thick(2).times(1), 8);
});
