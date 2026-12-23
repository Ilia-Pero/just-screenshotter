import { Box } from './box.ts';
import type { Grip } from './grip.ts';
import type { Point } from './point.ts';
import type { Session } from './session.ts';
import type { Draft, Typing } from './shape.ts';
import { Nothing } from './shape.ts';

/** One movement of the mouse, from pressing the button to releasing it. */
export interface Gesture {
  /**
   * The same movement, continued to the point. even tells whether what is drawn should have equal
   * sides.
   */
  moved(to: Point, even: boolean): Gesture;
  /** What it turns into once the button is up: a press that has not moved is a click. */
  lifted(): Gesture;
  /** The session as it looks in the middle of the movement. */
  now(): Session;
  paint(ctx: CanvasRenderingContext2D): void;
  /** The session after the button is released. */
  ended(typing: Typing): Promise<Session>;
}

/** The mouse button is up. */
export class Rest implements Gesture {
  private readonly session: Session;

  constructor(session: Session) {
    this.session = session;
  }

  moved(): Gesture {
    return this;
  }

  lifted(): Gesture {
    return this;
  }

  now(): Session {
    return this.session;
  }

  paint(ctx: CanvasRenderingContext2D): void {
    this.session.paint(ctx, new Nothing());
  }

  ended(): Promise<Session> {
    return Promise.resolve(this.session);
  }
}

/** Dragging out a new selection. */
export class Framing implements Gesture {
  private readonly session: Session;
  private readonly from: Point;
  private readonly to: Point;

  constructor(session: Session, from: Point, to: Point) {
    this.session = session;
    this.from = from;
    this.to = to;
  }

  moved(to: Point): Gesture {
    return new Framing(this.session, this.from, to);
  }

  lifted(): Gesture {
    return this;
  }

  now(): Session {
    return this.session.framed(new Box(this.from, this.to));
  }

  paint(ctx: CanvasRenderingContext2D): void {
    this.now().paint(ctx, new Nothing());
  }

  ended(): Promise<Session> {
    return Promise.resolve(this.now());
  }
}

/** Dragging the whole selection. */
export class Moving implements Gesture {
  private readonly session: Session;
  private readonly from: Point;
  private readonly to: Point;

  constructor(session: Session, from: Point, to: Point) {
    this.session = session;
    this.from = from;
    this.to = to;
  }

  moved(to: Point): Gesture {
    return new Moving(this.session, this.from, to);
  }

  lifted(): Gesture {
    return this;
  }

  now(): Session {
    return this.session.slid(this.to.minus(this.from));
  }

  paint(ctx: CanvasRenderingContext2D): void {
    this.now().paint(ctx, new Nothing());
  }

  ended(): Promise<Session> {
    return Promise.resolve(this.now());
  }
}

/** Resizing the selection by one of its handles. */
export class Resizing implements Gesture {
  private readonly session: Session;
  private readonly grip: Grip;
  private readonly to: Point;

  constructor(session: Session, grip: Grip, to: Point) {
    this.session = session;
    this.grip = grip;
    this.to = to;
  }

  moved(to: Point): Gesture {
    return new Resizing(this.session, this.grip, to);
  }

  lifted(): Gesture {
    return this;
  }

  now(): Session {
    return this.session.stretched(this.grip, this.to);
  }

  paint(ctx: CanvasRenderingContext2D): void {
    this.now().paint(ctx, new Nothing());
  }

  ended(): Promise<Session> {
    return Promise.resolve(this.now());
  }
}

/** Drawing a shape inside the selection. */
export class Drawing implements Gesture {
  private readonly session: Session;
  private readonly draft: Draft;

  constructor(session: Session, draft: Draft) {
    this.session = session;
    this.draft = draft;
  }

  moved(to: Point, even: boolean): Gesture {
    return new Drawing(this.session, this.draft.extended(to, even));
  }

  lifted(): Gesture {
    return this;
  }

  now(): Session {
    return this.session;
  }

  paint(ctx: CanvasRenderingContext2D): void {
    this.session.paint(ctx, this.draft);
  }

  ended(typing: Typing): Promise<Session> {
    return this.draft
      .settled(typing.within(this.session.place()))
      .then((mark) => this.session.drawn(mark));
  }
}

/**
 * A press that may turn out to be a click or a drag. Until the mouse has gone far enough, it is a
 * click; then the drag goes on from where it began.
 */
export class Touching implements Gesture {
  private readonly click: Gesture;
  private readonly drag: Gesture;
  private readonly from: Point;
  private readonly reach: number;

  constructor(click: Gesture, drag: Gesture, from: Point, reach: number) {
    this.click = click;
    this.drag = drag;
    this.from = from;
    this.reach = reach;
  }

  moved(to: Point, even: boolean): Gesture {
    return this.from.distance(to) > this.reach ? this.drag.moved(to, even) : this;
  }

  lifted(): Gesture {
    return this.click.lifted();
  }

  now(): Session {
    return this.click.now();
  }

  paint(ctx: CanvasRenderingContext2D): void {
    this.click.paint(ctx);
  }

  ended(typing: Typing): Promise<Session> {
    return this.click.ended(typing);
  }
}

/** Dragging the picked mark. */
export class Shifting implements Gesture {
  private readonly session: Session;
  private readonly from: Point;
  private readonly to: Point;

  constructor(session: Session, from: Point, to: Point) {
    this.session = session;
    this.from = from;
    this.to = to;
  }

  moved(to: Point): Gesture {
    return new Shifting(this.session, this.from, to);
  }

  lifted(): Gesture {
    return this;
  }

  now(): Session {
    return this.session.shifted(this.to.minus(this.from));
  }

  paint(ctx: CanvasRenderingContext2D): void {
    this.now().paint(ctx, new Nothing());
  }

  ended(): Promise<Session> {
    return Promise.resolve(this.now());
  }
}

/** Dragging one of the handles of the picked mark. */
export class Pulling implements Gesture {
  private readonly session: Session;
  private readonly handle: number;
  private readonly from: Point;
  private readonly to: Point;
  private readonly even: boolean;

  constructor(session: Session, handle: number, from: Point, to: Point, even: boolean) {
    this.session = session;
    this.handle = handle;
    this.from = from;
    this.to = to;
    this.even = even;
  }

  moved(to: Point, even: boolean): Gesture {
    return new Pulling(this.session, this.handle, this.from, to, even);
  }

  lifted(): Gesture {
    return this;
  }

  /** A click on a handle without a movement changes nothing. */
  now(): Session {
    return this.from.distance(this.to) < 1
      ? this.session
      : this.session.pulled(this.handle, this.to, this.even);
  }

  paint(ctx: CanvasRenderingContext2D): void {
    this.now().paint(ctx, new Nothing());
  }

  ended(): Promise<Session> {
    return Promise.resolve(this.now());
  }
}

/**
 * Typing the text of the picked mark anew. The point is where a person has pressed. typed tells
 * whether the field is open: while the button is down, it is not.
 */
export class Retyping implements Gesture {
  private readonly session: Session;
  private readonly at: Point;
  private readonly typed: boolean;

  constructor(session: Session, at: Point, typed: boolean) {
    this.session = session;
    this.at = at;
    this.typed = typed;
  }

  moved(): Gesture {
    return this;
  }

  lifted(): Gesture {
    return new Retyping(this.session, this.at, true);
  }

  now(): Session {
    return this.session;
  }

  /** The text that is in the field is not drawn. */
  paint(ctx: CanvasRenderingContext2D): void {
    (this.typed ? this.session.hidden() : this.session).paint(ctx, new Nothing());
  }

  ended(typing: Typing): Promise<Session> {
    return this.session.retyped(typing, this.at);
  }
}
