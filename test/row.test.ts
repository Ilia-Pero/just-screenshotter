import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Numeral } from '../src/numeral.ts';
import { Row } from '../src/row.ts';
import { Segment } from '../src/segment.ts';
import type { Mark } from '../src/shape.ts';
import { Even, ink, point } from './fakes.ts';

function numeral(number: number): Mark {
  return new Numeral(point(0, 0), number, ink(10), new Even());
}

function line(): Mark {
  return new Segment(point(0, 0), point(9, 9), ink(1));
}

/** The numbers of the marks, one after another. */
function shown(marks: ReadonlyArray<Mark>): string {
  return marks.map((mark) => mark.numbers().join()).join(' ');
}

test('counting begins with one', () => {
  assert.equal(new Row([]).next(), 1);
});

test('counting goes on from the last number', () => {
  assert.equal(new Row([numeral(1), numeral(7)]).next(), 8);
});

test('other marks do not interrupt counting', () => {
  assert.equal(new Row([numeral(1), line()]).next(), 2);
});

test('counting goes on from zero', () => {
  assert.equal(new Row([numeral(0)]).next(), 1);
});

test('the numbers after a removed one step back', () => {
  assert.equal(shown(new Row([1, 2, 3, 4].map(numeral)).without(1)), '1 2 3');
});

test('the numbers before a removed one stay', () => {
  assert.equal(shown(new Row([1, 2, 3].map(numeral)).without(2)), '1 2');
});

test('a row begun anew stays when a number of the first one is removed', () => {
  assert.equal(shown(new Row([1, 2, 1, 2].map(numeral)).without(0)), '1 1 2');
});

test('a number far ahead stays', () => {
  assert.equal(shown(new Row([1, 2, 9].map(numeral)).without(0)), '1 9');
});

test('marks between numbers do not keep the numbers from stepping back', () => {
  assert.equal(shown(new Row([numeral(1), line(), numeral(2)]).without(0)), ' 1');
});

test('numbers stay when another mark is removed', () => {
  assert.equal(shown(new Row([line(), numeral(1), numeral(2)]).without(0)), '1 2');
});
