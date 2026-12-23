import { Box } from './box.ts';
import { GRIPS } from './grip.ts';
import { Haze } from './haze.ts';
import type { Ink } from './ink.ts';
import { Point } from './point.ts';
import type { Draft, Mark } from './shape.ts';
import type { Shot } from './shot.ts';

/** A blurred part of the screenshot. The thickness of the ink is the size of the details it hides. */
export class Blur implements Draft, Mark {
  private readonly from: Point;
  private readonly to: Point;
  private readonly ink: Ink;
  private readonly shot: Shot;

  constructor(from: Point, to: Point, ink: Ink, shot: Shot) {
    this.from = from;
    this.to = to;
    this.ink = ink;
    this.shot = shot;
  }

  blank(): boolean {
    return this.bounds().blank();
  }

  lower(): boolean {
    return true;
  }

  paint(ctx: CanvasRenderingContext2D): void {
    const box = this.bounds().clipped(this.shot.bounds());
    if (!box.blank()) {
      new Haze(this.shot, box, this.ink.times(1)).paint(ctx);
    }
  }

  extended(to: Point, even: boolean): Draft {
    return new Blur(this.from, even ? to.squared(this.from) : to, this.ink, this.shot);
  }

  settled(): Promise<Mark> {
    return Promise.resolve(this);
  }

  /** All of it counts, and nothing around: another part may begin right beside it. */
  touched(at: Point): boolean {
    return this.bounds().holds(at);
  }

  bounds(): Box {
    return new Box(this.from, this.to);
  }

  handles(): ReadonlyArray<Point> {
    return GRIPS.map((grip) => grip.spot(this.bounds()));
  }

  pulled(handle: number, to: Point, even: boolean): Mark {
    return GRIPS.filter((_, index) => index === handle)
      .map((grip) =>
        even ? grip.squared(this.bounds(), to) : grip.pulled(this.bounds(), to),
      )
      .reduce<Mark>(
        (_, box) =>
          new Blur(
            new Point(box.left(), box.top()),
            new Point(box.right(), box.bottom()),
            this.ink,
            this.shot,
          ),
        this,
      );
  }

  shifted(by: Point): Mark {
    return new Blur(this.from.plus(by), this.to.plus(by), this.ink, this.shot);
  }

  tint(): Ink {
    return this.ink;
  }

  /** A blurred part has no colour of its own, so with another one it is the same. */
  tinted(ink: Ink): Mark {
    return ink.times(1) === this.ink.times(1)
      ? this
      : new Blur(this.from, this.to, ink, this.shot);
  }

  worded(): boolean {
    return false;
  }

  retyped(): Promise<Mark> {
    return Promise.resolve(this);
  }

  numbers(): ReadonlyArray<number> {
    return [];
  }

  numbered(): Mark {
    return this;
  }
}
