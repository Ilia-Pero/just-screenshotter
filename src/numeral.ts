import { Box } from './box.ts';
import type { Ink } from './ink.ts';
import { Point } from './point.ts';
import type { Ruler } from './ruler.ts';
import { font } from './ruler.ts';
import type { Draft, Mark, Typing } from './shape.ts';

/** The radius of the circle, in sizes of its letters. */
const RADIUS = 0.85;

/** How wide a number may be, in radiuses of the circle. A longer one gets smaller letters. */
const ROOM = 1.35;

/** The height of a figure, in sizes of its letters. */
const FIGURE = 0.72;

/** How many figures there may be. */
const LONGEST = 4;

/** A number in a circle: a step of an instruction. The thickness of the ink is the size of letters. */
export class Numeral implements Draft, Mark {
  private readonly at: Point;
  private readonly number: number;
  private readonly ink: Ink;
  private readonly ruler: Ruler;

  /** The point is the middle of the circle. */
  constructor(at: Point, number: number, ink: Ink, ruler: Ruler) {
    this.at = at;
    this.number = number;
    this.ink = ink;
    this.ruler = ruler;
  }

  blank(): boolean {
    return Number.isNaN(this.number);
  }

  lower(): boolean {
    return false;
  }

  /** The rim is of the colour of the figures, so that the circle is seen on its own colour. */
  paint(ctx: CanvasRenderingContext2D): void {
    const text = String(this.number);
    const letters = this.letters(text);
    ctx.save();
    this.ink.soak(ctx);
    ctx.beginPath();
    ctx.arc(this.at.x, this.at.y, this.ink.times(RADIUS), 0, 2 * Math.PI);
    ctx.fill();
    ctx.fillStyle = this.ink.opposite();
    ctx.strokeStyle = this.ink.opposite();
    ctx.lineWidth = this.ink.times(0.09);
    ctx.stroke();
    ctx.font = font(letters);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(text, this.at.x, this.at.y + (letters * FIGURE) / 2);
    ctx.restore();
  }

  /** Until the button is up, the circle follows the mouse. */
  extended(to: Point): Draft {
    return new Numeral(to, this.number, this.ink, this.ruler);
  }

  settled(): Promise<Mark> {
    return Promise.resolve(this);
  }

  touched(at: Point, reach: number): boolean {
    return this.at.distance(at) <= this.ink.times(RADIUS) + reach;
  }

  bounds(): Box {
    const radius = this.ink.times(RADIUS);
    return new Box(
      this.at.minus(new Point(radius, radius)),
      this.at.plus(new Point(radius, radius)),
    );
  }

  /** One handle beside the circle, at the corner of the square around it. */
  handles(): ReadonlyArray<Point> {
    const box = this.bounds();
    return [new Point(box.right(), box.bottom())];
  }

  pulled(_: number, to: Point): Mark {
    return this.tinted(this.ink.thick((this.at.distance(to) * Math.SQRT1_2) / RADIUS));
  }

  shifted(by: Point): Mark {
    return new Numeral(this.at.plus(by), this.number, this.ink, this.ruler);
  }

  tint(): Ink {
    return this.ink;
  }

  tinted(ink: Ink): Mark {
    return new Numeral(this.at, this.number, ink, this.ruler);
  }

  worded(): boolean {
    return true;
  }

  /** The number typed anew. An empty text leaves nothing, a text without figures changes nothing. */
  retyped(typing: Typing): Promise<Mark> {
    const text = String(this.number);
    const size = this.ink.times(1);
    return typing
      .words(
        this.at.minus(new Point(this.ruler.width(text, size) / 2, size * 0.6)),
        this.ink,
        text,
        { from: 0, to: text.length },
      )
      .then((written) => {
        const figures = written.text.replace(/\D/g, '').slice(0, LONGEST);
        const number = figures === '' && written.text.trim() !== '' ? this.number : parseInt(figures, 10);
        return number === this.number && written.ink.times(1) === size
          ? this
          : new Numeral(this.at, number, written.ink, this.ruler);
      });
  }

  numbers(): ReadonlyArray<number> {
    return [this.number];
  }

  numbered(number: number): Mark {
    return new Numeral(this.at, number, this.ink, this.ruler);
  }

  /** The size of letters with which the number fits into the circle. */
  private letters(text: string): number {
    const size = this.ink.times(1);
    return Math.min(size, (size * size * RADIUS * ROOM) / this.ruler.width(text, size));
  }
}
