import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Arrow } from '../src/arrow.ts';
import { Blur } from '../src/blur.ts';
import { Border, Oval } from '../src/form.ts';
import { Frame } from '../src/frame.ts';
import { Label } from '../src/label.ts';
import { Numeral } from '../src/numeral.ts';
import { Stroke } from '../src/stroke.ts';
import { Caret, Even, Script, Sheet, Sized, ink, point } from './fakes.ts';

const arrow = new Arrow(point(0, 0), point(100, 0), ink(2));
const frame = new Frame(point(10, 10), point(60, 40), ink(2), new Border());
const oval = new Frame(point(10, 10), point(60, 40), ink(2), new Oval());
const label = new Label(point(10, 10), 'Hello', ink(20), new Even());
const numeral = new Numeral(point(50, 50), 3, ink(20), new Even());
const blur = new Blur(point(10, 10), point(60, 40), ink(8), new Sheet(100, 80));
const stroke = new Stroke([point(0, 0), point(10, 0), point(10, 30)], ink(2));

test('the tail of an arrow is pulled by the first handle', () => {
  assert.deepEqual(arrow.pulled(0, point(50, 50), false).handles()[0], point(50, 50));
});

test('the tip of an arrow is pulled by the second handle', () => {
  assert.deepEqual(arrow.pulled(1, point(0, 70), false).handles()[1], point(0, 70));
});

test('the other end of an arrow stays when one is pulled', () => {
  assert.deepEqual(arrow.pulled(1, point(0, 70), false).handles()[0], point(0, 0));
});

test('a thick line is touched farther from its middle', () => {
  assert.equal(arrow.tinted(ink(20)).touched(point(50, 14), 5), true);
});

test('a thin line is not touched there', () => {
  assert.equal(arrow.touched(point(50, 14), 5), false);
});

test('a frame is touched on its line', () => {
  assert.equal(frame.touched(point(35, 11), 3), true);
});

test('the inside of a frame does not belong to it', () => {
  assert.equal(frame.touched(point(35, 25), 3), false);
});

test('a frame has a handle on every side and corner', () => {
  assert.equal(frame.handles().length, 8);
});

test('a frame is resized by its corner', () => {
  assert.equal(frame.pulled(7, point(90, 80), false).bounds().width(), 80);
});

test('a frame stays as it is if there is no such handle', () => {
  assert.equal(frame.pulled(99, point(90, 80), false), frame);
});

test('a corner with Shift makes a frame a square', () => {
  assert.equal(frame.pulled(7, point(90, 80), true).bounds().height(), 80);
});

test('the opposite corner stays when a frame becomes a square', () => {
  assert.equal(frame.pulled(0, point(0, 0), true).bounds().right(), 60);
});

test('a side with Shift resizes a frame as it does without', () => {
  assert.equal(frame.pulled(4, point(90, 80), true).bounds().height(), 30);
});

test('a frame drawn with Shift is a square', async () => {
  const drawn = await frame.extended(point(30, 50), true).settled(new Script(''));
  assert.equal(drawn.bounds().right(), 50);
});

test('an oval is touched on its line', () => {
  assert.equal(oval.touched(point(35, 11), 3), true);
});

test('the corner of the rectangle around an oval does not belong to it', () => {
  assert.equal(oval.touched(point(11, 11), 3), false);
});

test('the inside of an oval does not belong to it', () => {
  assert.equal(oval.touched(point(35, 25), 3), false);
});

test('an oval is touched between its top and its side', () => {
  assert.equal(
    oval.touched(point(35 + 25 * Math.SQRT1_2, 25 - 15 * Math.SQRT1_2), 1),
    true,
  );
});

test('an oval stays an oval when it is moved', () => {
  assert.equal(oval.shifted(point(5, 0)).touched(point(16, 11), 3), false);
});

test('an oval stays an oval when it is resized', () => {
  assert.equal(oval.pulled(7, point(90, 80), false).touched(point(89, 79), 3), false);
});

test('an oval stays an oval when its thickness changes', () => {
  assert.equal(oval.tinted(ink(4)).touched(point(11, 11), 3), false);
});

test('a tip pulled with Shift goes straight from the tail', () => {
  assert.equal(arrow.pulled(1, point(70, 4), true).bounds().height(), 0);
});

test('a freehand line is touched between its points', () => {
  assert.equal(stroke.touched(point(11, 15), 3), true);
});

test('a freehand line moves as a whole', () => {
  assert.equal(stroke.shifted(point(5, 7)).bounds().bottom(), 37);
});

test('a text is touched anywhere on its line', () => {
  assert.equal(label.touched(point(55, 30)), true);
});

test('a place right below a text does not belong to it', () => {
  assert.equal(label.touched(point(35, 36)), false);
});

test('a text is as wide as its letters', () => {
  assert.equal(label.bounds().width(), 50);
});

test('a text with larger letters is wider', () => {
  assert.equal(label.tinted(ink(40)).bounds().width(), 100);
});

test('a text typed anew takes the place of the old one', async () => {
  assert.equal((await label.retyped(new Script('Hi'), point(0, 0))).bounds().width(), 20);
});

test('a text left as it was is the same mark', async () => {
  assert.equal(await label.retyped(new Script('Hello'), point(0, 0)), label);
});

test('a text typed with larger letters is wider', async () => {
  assert.equal((await label.retyped(new Sized('Hello', 40), point(0, 0))).bounds().width(), 100);
});

test('a text of two lines is twice as tall', () => {
  assert.equal(
    new Label(point(0, 0), 'One\nTwo', ink(20), new Even()).bounds().height(),
    48,
  );
});

test('a text is as wide as its widest line', () => {
  assert.equal(
    new Label(point(0, 0), 'One\nThree\nTwo', ink(20), new Even()).bounds().width(),
    50,
  );
});

test('a text has a handle that makes its letters larger', () => {
  assert.equal(label.pulled(0, point(110, 58)).tint().times(1), 40);
});

test('letters do not vanish when the handle is pulled past the beginning', () => {
  assert.equal(label.pulled(0, point(-90, -90)).tint().times(1), 1);
});

test('the caret goes before the letter whose left half is clicked', async () => {
  const typed = await label.retyped(new Caret(), point(32, 20));
  assert.equal(await typed.retyped(new Script('2-2'), point(0, 0)), typed);
});

test('the caret goes to the second line when that is clicked', async () => {
  const lines = new Label(point(0, 0), 'One\nTwo', ink(20), new Even());
  const typed = await lines.retyped(new Caret(), point(11, 30));
  assert.equal(await typed.retyped(new Script('5-5'), point(0, 0)), typed);
});

test('a number is touched anywhere in its circle', () => {
  assert.equal(numeral.touched(point(50, 66), 0), true);
});

test('a number is not touched beside its circle', () => {
  assert.equal(numeral.touched(point(66, 66), 0), false);
});

test('a number stands where the button was released', async () => {
  const placed = await numeral.extended(point(90, 50)).settled(new Script(''));
  assert.equal(placed.touched(point(90, 50), 0), true);
});

test('a circle grows when its handle is pulled', () => {
  assert.equal(Math.round(numeral.pulled(0, point(84, 84)).bounds().height()), 68);
});

test('a number can be typed anew', async () => {
  assert.deepEqual((await numeral.retyped(new Script('12'))).numbers(), [12]);
});

test('a word does not become a number', async () => {
  assert.equal(await numeral.retyped(new Script('three')), numeral);
});

test('a number without a text disappears', async () => {
  assert.equal((await numeral.retyped(new Script(''))).blank(), true);
});

test('a number is replaced as a whole when it is typed anew', async () => {
  assert.deepEqual((await numeral.retyped(new Caret())).numbers(), [1]);
});

test('a blurred part lies under the other marks', () => {
  assert.equal(blur.lower(), true);
});

test('a blurred part is touched anywhere', () => {
  assert.equal(blur.touched(point(35, 25)), true);
});

test('a place beside a blurred part does not belong to it', () => {
  assert.equal(blur.touched(point(62, 25)), false);
});

test('a blurred part is resized by its corner', () => {
  assert.equal(blur.pulled(7, point(90, 80), false).bounds().width(), 80);
});

test('a blurred part with Shift is a square', async () => {
  const drawn = await blur.extended(point(30, 50), true).settled(new Script(''));
  assert.equal(drawn.bounds().right(), 50);
});

test('a line without a width is not a blurred part', () => {
  assert.equal(new Blur(point(10, 10), point(60, 10), ink(8), new Sheet(100, 80)).blank(), true);
});
