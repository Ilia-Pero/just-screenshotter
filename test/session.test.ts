import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Arrow } from '../src/arrow.ts';
import { Blur } from '../src/blur.ts';
import { Caption } from '../src/caption.ts';
import { Numeral } from '../src/numeral.ts';
import { Segment } from '../src/segment.ts';
import type { Session } from '../src/session.ts';
import { Stroke } from '../src/stroke.ts';
import { Brush, Crayon, Hand, Quill, Undercoat } from '../src/tool.ts';
import { Caret, Even, Script, Sheet, Sized, crossed, dragged, framed, fresh, point } from './fakes.ts';

const pencil = new Crayon(new Brush(3, 1, (at, ink) => new Stroke([at], ink)));
const line = new Brush(3, 1, (at, ink) => new Segment(at, at, ink));
const arrow = new Brush(3, 1, (at, ink) => new Arrow(at, at, ink));
const text = new Quill(new Brush(10, 1, (at, ink) => new Caption(at, ink, new Even())));
const numeral = new Brush(4, 1, (at, ink, number) => new Numeral(at, number, ink, new Even()));
const blur = new Undercoat(
  new Brush(4, 1, (at, ink) => new Blur(at, at, ink, new Sheet(100, 80))),
);

/** A session with an arrow from (20, 20) to (40, 20), which is picked. */
async function pointed(): Promise<Session> {
  return dragged(await framed(arrow), point(20, 20), point(40, 20), '');
}

/** The same session where nothing is picked and there is no tool. */
async function handed(): Promise<Session> {
  return (await pointed()).equipped(new Hand());
}

/** A session with the text "Hello" at (20, 20), which is picked. */
async function labelled(): Promise<Session> {
  return dragged(await framed(text), point(20, 20), point(20, 20), 'Hello');
}

test('a drag over the screenshot selects an area of the same width', async () => {
  assert.equal((await framed(new Hand())).place().width(), 50);
});

test('the selection is clipped by the edge of the screenshot', async () => {
  assert.equal(
    (await dragged(fresh(new Hand()), point(10, 10), point(500, 40), '')).place().right(),
    100,
  );
});

test('a click without a drag selects nothing', async () => {
  assert.equal(
    (await dragged(fresh(new Hand()), point(10, 10), point(10, 10), '')).place().blank(),
    true,
  );
});

test('without a tool, a drag inside the selection moves it', async () => {
  assert.equal(
    (await dragged(await framed(new Hand()), point(20, 20), point(30, 25), '')).place().left(),
    20,
  );
});

test('the selection cannot be dragged beyond the edge of the screenshot', async () => {
  assert.equal(
    (await dragged(await framed(new Hand()), point(20, 20), point(900, 20), '')).place().right(),
    100,
  );
});

test('a drag of a corner handle resizes the selection', async () => {
  assert.equal(
    (await dragged(await framed(new Hand()), point(60, 40), point(70, 60), '')).place().height(),
    50,
  );
});

test('a drag outside the selection starts a new one', async () => {
  assert.equal(
    (await dragged(await framed(new Hand()), point(70, 50), point(90, 70), '')).place().left(),
    70,
  );
});

test('a pencil stroke inside the selection stays on the screenshot', async () => {
  assert.equal(
    (await dragged(await framed(pencil), point(20, 20), point(30, 30), '')).marked(),
    true,
  );
});

test('the pencil does not move the selection', async () => {
  assert.equal(
    (await dragged(await framed(pencil), point(20, 20), point(30, 30), '')).place().left(),
    10,
  );
});

test('undo removes the only stroke', async () => {
  assert.equal(
    (await dragged(await framed(pencil), point(20, 20), point(30, 30), '')).undone().marked(),
    false,
  );
});

test('a click with the line tool draws nothing', async () => {
  assert.equal(
    (await dragged(await framed(line), point(20, 20), point(20, 20), '')).marked(),
    false,
  );
});

test('a label with some text stays on the screenshot', async () => {
  assert.equal(
    (await dragged(await framed(text), point(20, 20), point(20, 20), 'Hello')).marked(),
    true,
  );
});

test('a label of spaces does not get on the screenshot', async () => {
  assert.equal(
    (await dragged(await framed(text), point(20, 20), point(20, 20), '   ')).marked(),
    false,
  );
});

test('the cursor over a corner handle shows a diagonal resize', async () => {
  assert.equal((await framed(new Hand())).cursor(point(60, 40), false), 'nwse-resize');
});

test('the cursor inside the selection shows a move when there is no tool', async () => {
  assert.equal((await framed(new Hand())).cursor(point(35, 25), false), 'move');
});

test('the cursor over a mark shows that it can be picked', async () => {
  assert.equal((await handed()).cursor(point(30, 20), false), 'pointer');
});

test('an arrow is picked as soon as it is drawn', async () => {
  assert.equal((await pointed()).picked(), true);
});

test('a freehand line is not picked when it is drawn', async () => {
  assert.equal(
    (await dragged(await framed(pencil), point(20, 20), point(30, 30), '')).picked(),
    false,
  );
});

test('a click on a mark picks it when there is no tool', async () => {
  assert.equal(
    (await dragged(await handed(), point(30, 20), point(30, 20), '')).picked(),
    true,
  );
});

test('a click beside the marks picks nothing', async () => {
  assert.equal(
    (await dragged(await handed(), point(30, 35), point(30, 35), '')).picked(),
    false,
  );
});

test('a drag of a mark does not move the selection', async () => {
  assert.equal(
    (await dragged(await handed(), point(30, 20), point(35, 25), '')).place().left(),
    10,
  );
});

test('a drag of a mark moves the mark', async () => {
  assert.equal(
    (await dragged(await handed(), point(30, 20), point(30, 33), '')).cursor(point(30, 33), false),
    'pointer',
  );
});

test('the end of the arrow just drawn can be dragged with the same tool', async () => {
  const turned = await dragged(await pointed(), point(40, 20), point(20, 38), '');
  assert.equal(turned.equipped(new Hand()).cursor(point(20, 30), false), 'pointer');
});

test('a drag of the end of an arrow is undone at once', async () => {
  const turned = await dragged(await pointed(), point(40, 20), point(20, 38), '');
  assert.equal(turned.undone().equipped(new Hand()).cursor(point(30, 20), false), 'pointer');
});

test('a click on the end of an arrow adds nothing to undo', async () => {
  const clicked = await dragged(await pointed(), point(40, 20), point(40, 20), '');
  assert.equal(clicked.undone().marked(), false);
});

test('a press elsewhere draws the next arrow', async () => {
  const second = await dragged(await pointed(), point(20, 34), point(40, 34), '');
  assert.equal(second.undone().marked(), true);
});

test('the thickness of the picked mark changes', async () => {
  assert.equal((await pointed()).thick(9).thickness(), 9);
});

test('the next mark is as thick as the picked one has become', async () => {
  assert.equal((await pointed()).thick(9).released().thickness(), 9);
});

test('a mark picked without a tool does not bring the thickness back', async () => {
  assert.equal((await handed()).thick(9).thickness(), 0);
});

test('a mark picked by a click changes alone', async () => {
  const drawing = (await pointed()).equipped(pencil);
  const picked = await dragged(drawing, point(30, 20), point(30, 20), '');
  assert.equal(picked.thick(9).released().thickness(), 3);
});

test('the next text is as large as the one resized while it was typed', async () => {
  const typed = await (await framed(text))
    .press(point(20, 20), false)
    .ended(new Sized('Hello', 30));
  assert.equal(typed.released().thickness(), 30);
});

test('without a picked mark, the thickness of the tool changes', async () => {
  assert.equal((await framed(arrow)).thick(9).thickness(), 9);
});

test('there is no thickness without a tool and a picked mark', async () => {
  assert.equal((await framed(new Hand())).thickness(), 0);
});

test('the picked mark takes another colour', async () => {
  assert.equal((await pointed()).dyed('#00ff00').hue(), '#00ff00');
});

test('a colour given to a mark stays for the next ones', async () => {
  assert.equal((await pointed()).dyed('#00ff00').released().hue(), '#00ff00');
});

test('undo returns the colour of the mark', async () => {
  const dyed = (await pointed()).dyed('#00ff00').undone().equipped(new Hand());
  assert.equal((await dragged(dyed, point(30, 20), point(30, 20), '')).hue(), '#000000');
});

test('the picked mark is deleted', async () => {
  assert.equal((await pointed()).dropped().marked(), false);
});

test('a deleted mark can be brought back', async () => {
  assert.equal((await pointed()).dropped().undone().marked(), true);
});

test('a click on a text with the text tool changes the text', async () => {
  assert.equal(
    (await dragged(await labelled(), point(25, 25), point(25, 25), '')).marked(),
    false,
  );
});

test('a text typed anew does not become a second one', async () => {
  const changed = await dragged(await labelled(), point(25, 25), point(25, 25), 'Bye');
  assert.equal(changed.dropped().marked(), false);
});

test('a picked text is typed anew by a key', async () => {
  assert.equal(
    (await (await labelled()).rewrite().ended(new Script(''))).marked(),
    false,
  );
});

test('a double click on a text types it anew when there is no tool', async () => {
  const bare = (await labelled()).equipped(new Hand());
  assert.equal((await bare.twice(point(25, 25)).ended(new Script(''))).marked(), false);
});

test('a double click with the pencil types a text anew', async () => {
  const drawing = (await labelled()).equipped(pencil);
  assert.equal((await drawing.twice(point(25, 25)).ended(new Script(''))).marked(), false);
});

test('a click on a mark picks it while a tool is chosen', async () => {
  const drawing = (await pointed()).equipped(pencil);
  assert.equal((await dragged(drawing, point(30, 20), point(30, 20), '')).picked(), true);
});

test('a click on a mark draws nothing', async () => {
  const drawing = (await pointed()).equipped(pencil);
  const clicked = await dragged(drawing, point(30, 20), point(30, 20), '');
  assert.equal(clicked.undone().marked(), false);
});

test('a mark drawn earlier is picked after another one is drawn', async () => {
  const both = await dragged(await pointed(), point(20, 34), point(40, 34), '');
  const first = await dragged(both, point(30, 20), point(30, 20), '');
  assert.equal(first.dropped().equipped(new Hand()).cursor(point(30, 20), false), 'move');
});

test('a mark picked by a click is dragged while a tool is chosen', async () => {
  const drawing = (await pointed()).equipped(pencil);
  const picked = await dragged(drawing, point(30, 20), point(30, 20), '');
  const moved = await dragged(picked, point(30, 20), point(30, 33), '');
  assert.equal(moved.equipped(new Hand()).cursor(point(30, 33), false), 'pointer');
});

test('a mark that has just been drawn is dragged with the same tool', async () => {
  const moved = await dragged(await pointed(), point(30, 20), point(30, 33), '');
  assert.equal(moved.equipped(new Hand()).cursor(point(30, 33), false), 'pointer');
});

test('a drag with Ctrl draws over a mark', async () => {
  const second = await crossed(await pointed(), point(30, 20), point(30, 38));
  assert.equal(second.dropped().marked(), true);
});

test('the pencil draws over a mark', async () => {
  const drawing = (await pointed()).equipped(pencil);
  const second = await dragged(drawing, point(25, 20), point(20, 33), '');
  assert.equal(second.equipped(new Hand()).cursor(point(20, 33), false), 'pointer');
});

test('a mark stays where it is if the hand trembles', async () => {
  const same = await dragged(await handed(), point(30, 20), point(31, 21), '');
  assert.equal(same.undone().marked(), false);
});

test('the cursor of a shape shows that a mark can be moved', async () => {
  assert.equal((await pointed()).cursor(point(30, 20), false), 'move');
});

test('the cursor shows that Ctrl draws over a mark', async () => {
  assert.equal((await pointed()).cursor(point(30, 20), true), 'crosshair');
});

test('a text is moved with the text tool', async () => {
  const moved = await dragged(await labelled(), point(25, 25), point(50, 25), '');
  assert.equal(moved.equipped(new Hand()).cursor(point(51, 26), false), 'pointer');
});

test('the caret stands where a text has been clicked', async () => {
  const typed = await (await labelled())
    .press(point(31, 25), false)
    .lifted()
    .ended(new Caret());
  assert.equal((await typed.rewrite().ended(new Script('2-2'))) === typed, true);
});

test('the caret stands at the end when a text is typed anew by a key', async () => {
  const typed = await (await labelled()).rewrite().ended(new Caret());
  assert.equal((await typed.rewrite().ended(new Script('5-5'))) === typed, true);
});

test('a click outside the selection leaves it as it is', async () => {
  assert.equal(
    (await dragged(await pointed(), point(90, 70), point(91, 70), '')).place().width(),
    50,
  );
});

test('an undone change is brought back', async () => {
  assert.equal((await pointed()).undone().redone().marked(), true);
});

test('there is nothing to bring back until something is undone', async () => {
  assert.equal((await pointed()).regretted(), false);
});

test('a new mark takes the place of what was undone', async () => {
  const second = await dragged((await pointed()).undone(), point(20, 34), point(40, 34), '');
  assert.equal(second.regretted(), false);
});

test('a key moves the picked mark', async () => {
  const picked = await dragged(await handed(), point(30, 20), point(30, 20), '');
  assert.equal(picked.nudged(point(0, 10)).cursor(point(30, 30), false), 'pointer');
});

test('several presses of a key are undone together', async () => {
  const moved = (await pointed()).nudged(point(0, 1)).nudged(point(0, 1));
  assert.equal(moved.undone().undone().marked(), false);
});

test('the first number is one', async () => {
  assert.equal((await framed(numeral)).count(), 1);
});

test('every click brings the next number', async () => {
  const first = await dragged(await framed(numeral), point(20, 20), point(20, 20), '');
  const second = await dragged(first, point(35, 20), point(35, 20), '');
  assert.equal(second.count(), 3);
});

test('a number typed anew is counted on from', async () => {
  const first = await dragged(await framed(numeral), point(20, 20), point(20, 20), '');
  assert.equal((await first.rewrite().ended(new Script('7'))).count(), 8);
});

test('an undone number comes again', async () => {
  const first = await dragged(await framed(numeral), point(20, 20), point(20, 20), '');
  assert.equal(first.undone().count(), 1);
});

test('a blurred part has the thickness of its tool', async () => {
  const hidden = await dragged(await framed(blur), point(20, 20), point(40, 30), '');
  assert.equal(hidden.thickness(), 4);
});

test('a colour changes nothing in a blurred part', async () => {
  const hidden = await dragged(await framed(blur), point(20, 20), point(40, 30), '');
  assert.equal(hidden.dyed('#00ff00').undone().marked(), false);
});

test('a key does nothing to a picked arrow', async () => {
  assert.equal((await (await pointed()).rewrite().ended(new Script(''))).marked(), true);
});

test('a text left as it was adds nothing to undo', async () => {
  const same = await (await labelled()).rewrite().ended(new Script('Hello'));
  assert.equal(same.undone().marked(), false);
});

test('a new selection leaves the mark that was picked', async () => {
  assert.equal(
    (await dragged(await pointed(), point(70, 50), point(90, 70), '')).picked(),
    false,
  );
});

test('the cursor outside the selection stays a crosshair', async () => {
  assert.equal((await framed(new Hand())).cursor(point(90, 70), false), 'crosshair');
});

test('a new selection can be undone', async () => {
  const moved = await dragged(await framed(new Hand()), point(20, 20), point(30, 25), '');
  assert.equal(moved.undone().place().left(), 10);
});

test('an undone selection is brought back', async () => {
  const moved = await dragged(await framed(new Hand()), point(20, 20), point(30, 25), '');
  assert.equal(moved.undone().redone().place().left(), 20);
});

test('undo of a selection leaves the marks', async () => {
  const moved = await dragged(await handed(), point(50, 35), point(55, 38), '');
  assert.equal(moved.undone().marked(), true);
});

test('the first selection cannot be undone', async () => {
  assert.equal((await framed(new Hand())).begun(), false);
});

test('a mark dragged far away can be dragged back', async () => {
  const away = await dragged(await handed(), point(30, 20), point(99, 20), '');
  const back = await dragged(away, point(50, 20), point(30, 20), '');
  assert.equal(back.press(point(30, 20), false).now().picked(), true);
});

test('an arrow is drawn over a blurred part', async () => {
  const blurred = await dragged(await framed(blur), point(20, 20), point(45, 30), '');
  const drawn = await dragged(blurred.equipped(arrow), point(25, 25), point(45, 25), '');
  assert.equal(drawn.undone().marked(), true);
});

test('a blurred part is dragged with its own tool', async () => {
  const blurred = await dragged(await framed(blur), point(20, 20), point(45, 32), '');
  const moved = await dragged(blurred, point(28, 26), point(34, 26), '');
  assert.equal(moved.undone().undone().marked(), false);
});

test('a click of the pencil beside the picked mark only leaves the mark', async () => {
  const picked = (await pointed()).equipped(pencil).press(point(30, 20), false).now();
  const clicked = await dragged(picked, point(24, 30), point(24, 30), '');
  assert.equal(clicked.undone().marked(), false);
});

test('a short arrow is dragged by its middle', async () => {
  const short = await dragged(await framed(arrow), point(20, 20), point(32, 20), '');
  const moved = await dragged(short, point(26, 20), point(26, 30), '');
  assert.equal(moved.press(point(20, 30), false).now().picked(), true);
});

test('the size chosen for an empty text stays for the next one', async () => {
  const sized = await (await framed(text))
    .press(point(20, 20), false)
    .lifted()
    .ended(new Sized('', 30));
  assert.equal(sized.thickness(), 30);
});

test('a click on a handle of the selection does not resize it', async () => {
  const clicked = await dragged(await framed(new Hand()), point(57, 37), point(57, 37), '');
  assert.equal(clicked.place().right(), 60);
});

test('the handle of a thin blurred part responds where it is drawn', async () => {
  const thin = await dragged(await framed(blur), point(22, 20), point(40, 26), '');
  assert.equal((await dragged(thin, point(44, 23), point(50, 23), '')).undone().marked(), true);
});

test('a flat drag outside does not take the selection away', async () => {
  const flat = await dragged(await framed(new Hand()), point(70, 60), point(90, 60), '');
  assert.equal(flat.place().width(), 50);
});

test('a number dragged out of the selection stays at its edge', async () => {
  const placed = await dragged(await framed(numeral), point(30, 25), point(95, 25), '');
  assert.equal(placed.equipped(new Hand()).cursor(point(59, 25), false) === 'crosshair', false);
});

test('a colour chosen after a blurred part is shown', async () => {
  const blurred = await dragged(await framed(blur), point(20, 20), point(45, 30), '');
  assert.equal(blurred.dyed('#ffffff').hue(), '#ffffff');
});

test('the same thickness adds nothing to undo', async () => {
  assert.equal((await pointed()).thick(3).undone().begun(), false);
});
