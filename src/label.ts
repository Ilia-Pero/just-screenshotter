import { Box } from './box.ts';
import type { Ink } from './ink.ts';
import { Point } from './point.ts';
import type { Ruler } from './ruler.ts';
import { font } from './ruler.ts';
import type { Mark, Typing } from './shape.ts';

/** Letters written from the right, and letters written from the left. */
const LEFTWARD = /[\u0590-\u07ff\ufb1d-\ufdff\ufe70-\ufefc]/;
const RIGHTWARD = /[A-Za-z\u00c0-\u058f\u1e00-\u1fff\u3040-\ud7af]/;

/** The height of a line, in sizes of its letters. */
export const LINE = 1.2;

/**
 * How far below the top of a line its letters stand, in their sizes. So does a line in the field
 * where the text is typed; the usual fonts without serifs differ by less than a hundredth.
 */
const BASE = 0.946;

/**
 * A text of one line or several. The point is the top left corner of the first line, the thickness
 * of the ink is the size of the letters.
 */
export class Label implements Mark {
  private readonly at: Point;
  private readonly text: string;
  private readonly ink: Ink;
  private readonly ruler: Ruler;

  constructor(at: Point, text: string, ink: Ink, ruler: Ruler) {
    this.at = at;
    this.text = text;
    this.ink = ink;
    this.ruler = ruler;
  }

  blank(): boolean {
    return this.text.trim() === '';
  }

  lower(): boolean {
    return false;
  }

  paint(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    this.ink.soak(ctx);
    ctx.font = font(this.ink.times(1));
    ctx.textBaseline = 'alphabetic';
    this.lines().forEach((line, index) =>
      ctx.fillText(line, this.at.x, this.at.y + this.ink.times(LINE * index + BASE)),
    );
    ctx.restore();
  }

  /** A text is large enough to be hit, and another one can begin right below it. */
  touched(at: Point): boolean {
    return this.bounds().holds(at);
  }

  bounds(): Box {
    const lines = this.lines();
    const size = this.ink.times(1);
    return new Box(
      this.at,
      this.at.plus(
        new Point(
          Math.max(...lines.map((line) => this.ruler.width(line, size))),
          this.ink.times(LINE * lines.length),
        ),
      ),
    );
  }

  /** One handle at the bottom right corner, which makes the letters larger. */
  handles(): ReadonlyArray<Point> {
    const box = this.bounds();
    return [new Point(box.right(), box.bottom())];
  }

  pulled(_: number, to: Point): Mark {
    const box = this.bounds();
    const across = new Point(box.width(), box.height());
    const by = to.minus(this.at);
    const share =
      (by.x * across.x + by.y * across.y) / (across.x * across.x + across.y * across.y);
    return this.tinted(this.ink.thick(this.ink.times(share)));
  }

  shifted(by: Point): Mark {
    return new Label(this.at.plus(by), this.text, this.ink, this.ruler);
  }

  tint(): Ink {
    return this.ink;
  }

  tinted(ink: Ink): Mark {
    return new Label(this.at, this.text, ink, this.ruler);
  }

  worded(): boolean {
    return true;
  }

  /** The caret stands where a person has pressed. */
  retyped(typing: Typing, at: Point): Promise<Mark> {
    const caret = this.caret(at);
    return typing
      .words(this.at, this.ink, this.text, { from: caret, to: caret })
      .then((written) =>
        written.text === this.text && written.ink.times(1) === this.ink.times(1)
          ? this
          : new Label(written.at, written.text, written.ink, this.ruler),
      );
  }

  numbers(): ReadonlyArray<number> {
    return [];
  }

  numbered(): Mark {
    return this;
  }

  /** How many letters of the text are before the point. */
  private caret(at: Point): number {
    const lines = this.lines();
    const by = at.minus(this.at);
    const row = Math.min(
      Math.max(Math.floor(by.y / this.ink.times(LINE)), 0),
      lines.length - 1,
    );
    const line = lines.slice(row, row + 1).join('');
    const size = this.ink.times(1);
    // A Hebrew line begins at its right end.
    const across =
      LEFTWARD.test(line) && !RIGHTWARD.test(line) ? this.ruler.width(line, size) - by.x : by.x;
    const before = Array.from({ length: line.length }, (_, index) => index + 1).filter(
      (count) =>
        this.ruler.width(line.slice(0, count), size) +
          this.ruler.width(line.slice(0, count - 1), size) <=
        2 * across,
    ).length;
    return lines.slice(0, row).reduce((sum, upper) => sum + upper.length + 1, before);
  }

  private lines(): ReadonlyArray<string> {
    return this.text.split('\n');
  }
}
