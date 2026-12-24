import type { Box } from './box.ts';
import type { Point } from './point.ts';
import { Row } from './row.ts';
import type { Mark, Paint, Shape } from './shape.ts';
import { Nothing } from './shape.ts';

/**
 * The marks after one change. The reason is the same for changes that go on and on, such as
 * every notch of the thickness: they are undone together.
 */
interface Step {
  readonly reason: string;
  readonly marks: ReadonlyArray<Mark>;
  /** If the step has changed the selection: what it was, and what it has become. */
  readonly areas: ReadonlyArray<Change>;
}

/** A change of the selection. */
interface Change {
  readonly before: Box;
  readonly after: Box;
}

/** Everything drawn over the screenshot: all steps of the work, and which mark is picked. */
export class Sketch implements Paint {
  private readonly steps: ReadonlyArray<Step>;
  private readonly choice: ReadonlyArray<number>;
  private readonly held: boolean;
  private readonly later: ReadonlyArray<Step>;

  /**
   * choice is the number of the picked mark, or nothing. held tells whether a person has picked it:
   * a mark that has just been drawn is picked by itself. later holds the steps that were undone,
   * the nearest first.
   */
  constructor(
    steps: ReadonlyArray<Step>,
    choice: ReadonlyArray<number>,
    held = false,
    later: ReadonlyArray<Step> = [],
  ) {
    this.steps = steps;
    this.choice = choice;
    this.held = held;
    this.later = later;
  }

  blank(): boolean {
    return this.marks().length === 0;
  }

  paint(ctx: CanvasRenderingContext2D): void {
    this.with(new Nothing()).paint(ctx);
  }

  /** The marks together with a shape that is still being drawn. */
  with(draft: Shape): Paint {
    const shapes: ReadonlyArray<Shape> = [...this.marks(), draft];
    return {
      paint: (ctx) =>
        [
          ...shapes.filter((shape) => shape.lower()),
          ...shapes.filter((shape) => !shape.lower()),
        ].forEach((shape) => shape.paint(ctx)),
    };
  }

  /** The sketch as it looks while the picked mark is typed anew. */
  hidden(): Sketch {
    return this.next(
      '',
      this.marks().filter((_, index) => !this.chosen(index)),
      [],
    );
  }

  /** The sketch with one more mark over the others. */
  plus(mark: Mark): Sketch {
    return this.next('', [...this.marks(), mark], []);
  }

  /** The number for the next mark that shows one. */
  count(): number {
    return new Row(this.marks()).next();
  }

  /** True if there is something to undo. */
  begun(): boolean {
    return this.steps.length > 0;
  }

  /** True if something has been undone and can be brought back. */
  regretted(): boolean {
    return this.later.length > 0;
  }

  /** The sketch where the selection has changed. The marks are the same. */
  framed(before: Box, after: Box): Sketch {
    return new Sketch(
      [...this.steps, { reason: '', marks: this.marks(), areas: [{ before, after }] }],
      this.choice,
      this.held,
    );
  }

  /** The selection before the last change, if it was the selection that has changed. */
  formerly(now: Box): Box {
    return this.steps
      .slice(-1)
      .reduce<ReadonlyArray<Change>>((_, step) => step.areas, [])
      .reduce((_, change) => change.before, now);
  }

  /** The selection after the change that was undone last, if it was the selection that had changed. */
  thereafter(now: Box): Box {
    return this.later
      .slice(0, 1)
      .reduce<ReadonlyArray<Change>>((_, step) => step.areas, [])
      .reduce((_, change) => change.after, now);
  }

  /** The sketch before its last change. */
  undone(): Sketch {
    return new Sketch(this.steps.slice(0, -1), [], false, [
      ...this.steps.slice(-1),
      ...this.later,
    ]);
  }

  /** The sketch with the change that was undone last. */
  redone(): Sketch {
    return new Sketch(
      [...this.steps, ...this.later.slice(0, 1)],
      [],
      false,
      this.later.slice(1),
    );
  }

  /** The picked mark, or nothing. */
  picked(): ReadonlyArray<Mark> {
    return this.marks().filter((_, index) => this.chosen(index));
  }

  /**
   * The sketch where the topmost mark at the point is picked, or none if there is none. lower tells
   * whether a mark that lies under the drawings counts too.
   */
  picking(at: Point, reach: number, lower = true): Sketch {
    const marks = this.marks();
    const found = marks
      .map((mark, index) => (mark.touched(at, reach) ? index : -1))
      .filter((index) => index >= 0);
    const upper = found.filter((index) => marks.slice(index, index + 1).some((mark) => !mark.lower()));
    return new Sketch(
      this.steps,
      (upper.length > 0 || !lower ? upper : found).slice(-1),
      true,
      this.later,
    );
  }

  /** True if a person has picked a mark: one that has just been drawn is picked by itself. */
  taken(): boolean {
    return this.held && this.choice.length > 0;
  }

  /** True if a person has picked the mark at the point. */
  holding(at: Point, reach: number): boolean {
    return this.held && this.picked().some((mark) => mark.touched(at, reach));
  }

  /** The sketch where the last mark is picked. */
  latest(): Sketch {
    const last = this.marks().length - 1;
    return new Sketch(
      this.steps,
      [last].filter((index) => index >= 0),
      false,
      this.later,
    );
  }

  /** The sketch where no mark is picked. */
  released(): Sketch {
    return new Sketch(this.steps, [], false, this.later);
  }

  /** The sketch where the picked mark has changed. The same one if the mark is still the same. */
  changed(change: (mark: Mark) => Mark, reason: string): Sketch {
    const marks = this.marks();
    const next = marks.map((mark, index) => (this.chosen(index) ? change(mark) : mark));
    return next.every((mark, index) => mark === marks[index])
      ? this
      : this.next(reason, next, this.choice);
  }

  /** The sketch without the picked mark. */
  dropped(): Sketch {
    return this.choice.reduce<Sketch>(
      (sketch, index) => sketch.next('', new Row(this.marks()).without(index), []),
      this,
    );
  }

  private next(
    reason: string,
    marks: ReadonlyArray<Mark>,
    choice: ReadonlyArray<number>,
  ): Sketch {
    const full = reason === '' ? '' : `${reason} ${choice.join()}`;
    const same = full !== '' && this.steps.slice(-1).some((step) => step.reason === full);
    return new Sketch(
      [...(same ? this.steps.slice(0, -1) : this.steps), { reason: full, marks, areas: [] }],
      choice,
      this.held && choice.length > 0,
    );
  }

  private chosen(index: number): boolean {
    return this.choice.indexOf(index) >= 0;
  }

  private marks(): ReadonlyArray<Mark> {
    return this.steps.slice(-1).reduce<ReadonlyArray<Mark>>((_, step) => step.marks, []);
  }
}
