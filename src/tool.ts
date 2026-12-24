import type { Gesture } from './gesture.ts';
import { Drawing, Moving } from './gesture.ts';
import { Ink } from './ink.ts';
import type { Point } from './point.ts';
import type { Session } from './session.ts';
import type { Draft } from './shape.ts';

/** The tool chosen on the panel: what the mouse does inside the selection. */
export interface Tool {
  /** The cursor. over tells whether there is a mark under it. */
  cursor(over: boolean): string;
  /** The movement that starts with a press at the point. A mark at the point can be changed. */
  gesture(session: Session, at: Point, color: string): Gesture;
  /** The movement that leaves the marks alone, even if there is one at the point. */
  fresh(session: Session, at: Point, color: string): Gesture;
  /** True if it can change the marks that lie under the drawings. The others draw over them. */
  lower(): boolean;
  /** The thickness of what it draws. Zero if it does not draw. */
  thickness(): number;
  /** The same tool that draws with another thickness. */
  thick(width: number): Tool;
}

/** No tool is chosen: the mouse picks and moves the marks, and moves the selection. */
export class Hand implements Tool {
  cursor(over: boolean): string {
    return over ? 'pointer' : 'move';
  }

  gesture(session: Session, at: Point): Gesture {
    return session.take(at, this.fresh(session, at));
  }

  fresh(session: Session, at: Point): Gesture {
    return session.pressed(at, new Moving(session.released(), at, at));
  }

  lower(): boolean {
    return true;
  }

  thickness(): number {
    return 0;
  }

  thick(): Tool {
    return this;
  }
}

/** A drawing tool: thickness, opacity and the shape it starts. A mark in its way is dragged. */
export class Brush implements Tool {
  private readonly width: number;
  private readonly alpha: number;
  private readonly sprout: (at: Point, ink: Ink, number: number) => Draft;
  private readonly least: number;

  /**
   * sprout makes a shape at the point. The number is the next one among the numbers. least is the
   * smallest thickness that makes sense.
   */
  constructor(
    width: number,
    alpha: number,
    sprout: (at: Point, ink: Ink, number: number) => Draft,
    least = 1,
  ) {
    this.width = width;
    this.alpha = alpha;
    this.sprout = sprout;
    this.least = least;
  }

  cursor(over: boolean): string {
    return over ? 'move' : 'crosshair';
  }

  gesture(session: Session, at: Point, color: string): Gesture {
    return session.take(at, this.fresh(session, at, color));
  }

  fresh(session: Session, at: Point, color: string): Gesture {
    const drawing = new Drawing(
      session.released(),
      this.sprout(at, new Ink(color, this.width, this.alpha, this.least), session.count()),
    );
    return session.pressed(at, drawing, drawing);
  }

  lower(): boolean {
    return false;
  }

  thickness(): number {
    return this.width;
  }

  thick(width: number): Tool {
    return new Brush(Math.max(width, this.least), this.alpha, this.sprout, this.least);
  }
}

/** A tool for freehand lines. They are drawn over each other, so a mark in the way is only clicked. */
export class Crayon implements Tool {
  private readonly brush: Tool;

  constructor(brush: Tool) {
    this.brush = brush;
  }

  cursor(over: boolean): string {
    return over ? 'pointer' : 'crosshair';
  }

  /** A click beside the picked mark only leaves it: a dot there would be a surprise. */
  gesture(session: Session, at: Point, color: string): Gesture {
    const line = this.fresh(session, at, color);
    return session.touch(at, session.picked() ? session.pressed(at, line) : line);
  }

  fresh(session: Session, at: Point, color: string): Gesture {
    return this.brush.fresh(session, at, color);
  }

  lower(): boolean {
    return false;
  }

  thickness(): number {
    return this.brush.thickness();
  }

  thick(width: number): Tool {
    return new Crayon(this.brush.thick(width));
  }
}

/** A tool for texts: a click on a text that is already there changes it. */
export class Quill implements Tool {
  private readonly brush: Tool;

  constructor(brush: Tool) {
    this.brush = brush;
  }

  cursor(): string {
    return 'text';
  }

  gesture(session: Session, at: Point, color: string): Gesture {
    return session.reword(at, this.brush.gesture(session, at, color));
  }

  fresh(session: Session, at: Point, color: string): Gesture {
    return this.brush.fresh(session, at, color);
  }

  lower(): boolean {
    return false;
  }

  thickness(): number {
    return this.brush.thickness();
  }

  thick(width: number): Tool {
    return new Quill(this.brush.thick(width));
  }
}

/** A tool for what lies under the drawings. Only it, or the bare hand, changes such marks. */
export class Undercoat implements Tool {
  private readonly brush: Tool;

  constructor(brush: Tool) {
    this.brush = brush;
  }

  cursor(over: boolean): string {
    return this.brush.cursor(over);
  }

  gesture(session: Session, at: Point, color: string): Gesture {
    return this.brush.gesture(session, at, color);
  }

  fresh(session: Session, at: Point, color: string): Gesture {
    return this.brush.fresh(session, at, color);
  }

  lower(): boolean {
    return true;
  }

  thickness(): number {
    return this.brush.thickness();
  }

  thick(width: number): Tool {
    return new Undercoat(this.brush.thick(width));
  }
}
