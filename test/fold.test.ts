import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Fold } from '../src/fold.ts';
import { Even } from './fakes.ts';

/** The text folded where a line has room for so many letters. */
function folded(text: string, letters: number): string {
  return new Fold(text, letters * 5, 10, new Even()).folded();
}

test('a text that fits is not folded', () => {
  assert.equal(folded('press here', 10), 'press here');
});

test('a long text is folded between words', () => {
  assert.equal(folded('press here to open', 12), 'press here\nto open');
});

test('a text is folded as many times as it needs', () => {
  assert.equal(folded('one two three', 5), 'one\ntwo\nthree');
});

test('a word that ends at the edge stays on its line', () => {
  assert.equal(folded('press here', 5), 'press\nhere');
});

test('a word that is too long is folded inside', () => {
  assert.equal(folded('screenshot', 6), 'screen\nshot');
});

test('a compound word is folded after its hyphen', () => {
  assert.equal(folded('a well-known', 8), 'a well-\nknown');
});

test('the lines a person has made stay', () => {
  assert.equal(folded('a\nb c', 2), 'a\nb\nc');
});

test('a text is folded even where not a single letter fits', () => {
  assert.equal(folded('ab', 0), 'a\nb');
});

test('a space at the end of a line does not begin another one', () => {
  assert.equal(folded('press \nhere', 5), 'press\nhere');
});

test('an emoji is not cut in half', () => {
  assert.equal(folded('😀😀😀', 5), '😀😀\n😀');
});

test('a family of joined emoji stays together', () => {
  assert.equal(folded('👩‍👧👩‍👧', 7), '👩‍👧\n👩‍👧');
});

test('a Japanese text is folded between its signs', () => {
  assert.equal(folded('OK ボタンを押す', 6), 'OK ボタン\nを押す');
});

test('a line does not begin with a full stop', () => {
  assert.equal(folded('押す。次', 2), '押\nす。\n次');
});
