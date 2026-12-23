import type { Box } from './box.ts';
import { Cut } from './cut.ts';
import type { Gesture } from './gesture.ts';
import { Framing, Pulling, Resizing, Rest, Retyping, Shifting, Touching } from './gesture.ts';
import type { Grip } from './grip.ts';
import { GRIPS } from './grip.ts';
import { Point } from './point.ts';
import type { Mark, Shape, Typing } from './shape.ts';
import type { Shot } from './shot.ts';
import type { Sketch } from './sketch.ts';
import type { Tool } from './tool.ts';

/**
 * Work on one screenshot: what is selected, what is drawn and with what.
 * unit is the number of screenshot pixels in one pixel of the window.
 */
export class Session {
  private readonly shot: Shot;
  private readonly box: Box;
  private readonly sketch: Sketch;
  private readonly tool: Tool;
  private readonly color: string;
  private readonly unit: number;

  constructor(shot: Shot, box: Box, sketch: Sketch, tool: Tool, color: string, unit: number) {
    this.shot = shot;
    this.box = box;
    this.sketch = sketch;
    this.tool = tool;
    this.color = color;
    this.unit = unit;
  }

  /** The session with another selection, clipped by the edges of the screenshot. */
  framed(box: Box): Session {
    return this.selected(box.clipped(this.shot.bounds()));
  }

  /** The session where the selection is moved but stays within the screenshot. */
  slid(by: Point): Session {
    return this.selected(this.box.shifted(by).inside(this.shot.bounds()));
  }

  stretched(grip: Grip, to: Point): Session {
    return this.framed(grip.pulled(this.box, to));
  }

  /**
   * The session with one more mark. The mark is picked at once, except a freehand line: they are
   * drawn in a row, and the outline would be in the way. The tool keeps the thickness, even that
   * of a blank mark: it may have changed while a text was typed.
   */
  drawn(mark: Mark): Session {
    const sketch = mark.blank() ? this.sketch : this.sketch.plus(this.seen(mark));
    const changeable = mark.worded() || mark.handles().length > 0;
    return new Session(
      this.shot,
      this.box,
      changeable && !mark.blank() ? sketch.latest() : sketch,
      this.tool.thick(mark.tint().times(1)),
      this.color,
      this.unit,
    );
  }

  undone(): Session {
    return this.with(this.sketch.formerly(this.box), this.sketch.undone());
  }

  /** The session with the change that was undone last. */
  redone(): Session {
    return this.with(this.sketch.thereafter(this.box), this.sketch.redone());
  }

  equipped(tool: Tool): Session {
    return new Session(
      this.shot,
      this.box,
      this.sketch.released(),
      tool,
      this.color,
      this.unit,
    );
  }

  /** The session with another colour: of the picked mark and of the ones to come. */
  dyed(color: string): Session {
    return new Session(
      this.shot,
      this.box,
      this.sketch.changed(
        (mark) => (mark.tint().css() === color ? mark : mark.tinted(mark.tint().dyed(color))),
        '',
      ),
      this.tool,
      color,
      this.unit,
    );
  }

  /**
   * The session with another thickness: of the picked mark and of the tool. A mark that a person
   * has picked among the others changes alone.
   */
  thick(width: number): Session {
    return new Session(
      this.shot,
      this.box,
      this.sketch.changed((mark) => {
        const ink = mark.tint().thick(width);
        return ink.times(1) === mark.tint().times(1) ? mark : mark.tinted(ink);
      }, 'thick'),
      this.sketch.taken() ? this.tool : this.tool.thick(width),
      this.color,
      this.unit,
    );
  }

  /** The session where no mark is picked. */
  released(): Session {
    return this.with(this.box, this.sketch.released());
  }

  /** The session without the picked mark. */
  dropped(): Session {
    return this.with(this.box, this.sketch.dropped());
  }

  /** The session as it looks while the picked mark is typed anew. */
  hidden(): Session {
    return this.with(this.box, this.sketch.hidden());
  }

  /** The session where the picked mark is moved. */
  shifted(by: Point): Session {
    return this.moved(by, '');
  }

  /**
   * The session where the picked mark is moved a little by a key: so many pixels of the window.
   * Presses in a row are undone together.
   */
  nudged(by: Point): Session {
    return this.moved(by.times(this.unit), 'nudge');
  }

  /**
   * The session where the picked mark is pulled by one of its handles. even tells whether its sides
   * should be equal.
   */
  pulled(handle: number, to: Point, even: boolean): Session {
    return this.with(
      this.box,
      this.sketch.changed((mark) => mark.pulled(handle, to, even), ''),
    );
  }

  /**
   * The session with the text of the picked mark typed anew. An empty text removes the mark. The
   * point is where a person has pressed.
   */
  retyped(typing: Typing, at: Point): Promise<Session> {
    return this.sketch.picked().reduce<Promise<Session>>(
      (before, mark) =>
        before.then((session) =>
          mark.retyped(typing.within(this.box), at).then((typed) => {
            if (typed === mark) {
              return session;
            }
            return typed.blank()
              ? session.dropped()
              : session.with(
                  session.box,
                  session.sketch.changed(() => typed, ''),
                );
          }),
        ),
      Promise.resolve(this),
    );
  }

  /** True if something is drawn on the screenshot. */
  marked(): boolean {
    return !this.sketch.blank();
  }

  /** True if there is something to undo. */
  begun(): boolean {
    return this.sketch.begun();
  }

  /** True if something has been undone and can be brought back. */
  regretted(): boolean {
    return this.sketch.regretted();
  }

  /** The number for the next mark that shows one. */
  count(): number {
    return this.sketch.count();
  }

  /** True if a mark is picked. */
  picked(): boolean {
    return this.sketch.picked().length > 0;
  }

  /** The thickness of the picked mark, or of the tool if none is picked. Zero if there is none. */
  thickness(): number {
    return this.sketch
      .picked()
      .reduce((_, mark) => mark.tint().times(1), this.tool.thickness());
  }

  /** The thickness of what the tool draws. Zero if it does not draw. */
  strength(): number {
    return this.tool.thickness();
  }

  /** The colour of the picked mark, or of the marks to come if none is picked. */
  hue(): string {
    return this.sketch
      .picked()
      .filter((mark) => !mark.lower())
      .reduce((_, mark) => mark.tint().css(), this.color);
  }

  /** The selection. */
  place(): Box {
    return this.box;
  }

  /** The whole screenshot. */
  sheet(): Box {
    return this.shot.bounds();
  }

  /**
   * The movement that starts when the mouse button is pressed at the point. over tells to draw
   * even over a mark that is there.
   */
  press(at: Point, over: boolean): Gesture {
    if (this.box.blank()) {
      return this.framing(at);
    }
    if (over && this.box.holds(at)) {
      return this.tool.fresh(this, at, this.color);
    }
    const handle = this.handle(at);
    if (handle >= 0) {
      return new Pulling(this, handle, at, at, false);
    }
    for (const grip of GRIPS) {
      if (grip.near(this.box, at, this.reach())) {
        return this.pressed(at, new Resizing(this, grip, at), new Rest(this));
      }
    }
    return this.box.holds(at) ? this.tool.gesture(this, at, this.color) : this.framing(at);
  }

  /**
   * Dragging the mark at the point: the picked one, or else the topmost. A click picks the topmost
   * one. If there is no mark, the other movement.
   */
  take(at: Point, otherwise: Gesture): Gesture {
    const next = this.picking(at);
    const dragged = this.sketch.holding(at, this.reach()) ? this : next;
    return next.picked()
      ? this.pressed(at, new Shifting(dragged, at, at), new Rest(next))
      : otherwise;
  }

  /**
   * The same, but only the mark a person has picked is dragged. A press on another one either picks
   * it or, if the mouse moves, begins the other movement.
   */
  touch(at: Point, otherwise: Gesture): Gesture {
    if (this.sketch.holding(at, this.reach())) {
      return this.take(at, otherwise);
    }
    const next = this.picking(at);
    return next.picked() ? this.pressed(at, otherwise, new Rest(next)) : otherwise;
  }

  /**
   * Typing the text at the point anew after a click, or dragging the text. If there is no text, the
   * other movement.
   */
  reword(at: Point, otherwise: Gesture): Gesture {
    const next = this.picking(at);
    return next.worded()
      ? this.pressed(at, new Shifting(next, at, at), new Retyping(next, at, false))
      : otherwise;
  }

  /** A press that becomes the drag if the mouse moves, and the click if it does not. */
  pressed(at: Point, drag: Gesture, click: Gesture = new Rest(this.released())): Gesture {
    return new Touching(click, drag, at, 3 * this.unit);
  }

  /** What a double click at the point leads to: a text is typed anew. */
  twice(at: Point): Gesture {
    const next = this.picking(at);
    return next.worded() ? new Retyping(next, at, true) : new Rest(this);
  }

  /** Typing the text of the picked mark anew, from its end, if it has a text. */
  rewrite(): Gesture {
    return this.sketch
      .picked()
      .filter((mark) => mark.worded())
      .map((mark) => mark.bounds())
      .reduce<Gesture>(
        (_, box) => new Retyping(this, new Point(box.right(), box.bottom()), true),
        new Rest(this),
      );
  }

  /** The shape of the cursor over the point. over is the same as for a press. */
  cursor(at: Point, over: boolean): string {
    if (this.box.blank()) {
      return 'crosshair';
    }
    if (over && this.box.holds(at)) {
      return this.tool.cursor(false);
    }
    if (this.handle(at) >= 0) {
      return 'pointer';
    }
    for (const grip of GRIPS) {
      if (grip.near(this.box, at, this.reach())) {
        return grip.cursor();
      }
    }
    return this.box.holds(at) ? this.tool.cursor(this.picking(at).picked()) : 'crosshair';
  }

  /** Draws the screenshot, the shade around the selection, the sketch and the current draft. */
  paint(ctx: CanvasRenderingContext2D, draft: Shape): void {
    this.shot.paint(ctx);
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.beginPath();
    this.shot.bounds().trace(ctx);
    this.box.trace(ctx);
    ctx.fill('evenodd');
    ctx.beginPath();
    this.box.trace(ctx);
    ctx.clip();
    this.sketch.with(draft).paint(ctx);
    ctx.restore();
    if (!this.box.blank()) {
      this.outline(ctx);
      this.sketch.picked().forEach((mark) => this.point(ctx, mark));
    }
  }

  cut(): Cut {
    return new Cut(this.shot, this.box, this.sketch);
  }

  private with(box: Box, sketch: Sketch): Session {
    return new Session(this.shot, box, sketch, this.tool, this.color, this.unit);
  }

  /** The mark, but a number that was dragged out of the selection comes back to its edge. */
  private seen(mark: Mark): Mark {
    return mark.numbers().length > 0 ? this.kept(mark, new Point(0, 0)) : mark;
  }

  /** The moved mark. A part of it always stays in the selection, so that it can be dragged back. */
  private kept(mark: Mark, by: Point): Mark {
    const from = mark.bounds();
    const to = from.shifted(by).within(this.box, 16 * this.unit);
    return mark.shifted(new Point(to.left() - from.left(), to.top() - from.top()));
  }

  private moved(by: Point, reason: string): Session {
    return by.x === 0 && by.y === 0
      ? this
      : this.with(
          this.box,
          this.sketch.changed((mark) => this.kept(mark, by), reason),
        );
  }

  /**
   * The session with another selection. This can be undone, except for the very first one. A
   * selection without a single pixel does not take the place of a real one.
   */
  private selected(box: Box): Session {
    if (box.blank() && !this.box.blank()) {
      return this;
    }
    return this.with(
      box,
      this.box.blank() || box.same(this.box) ? this.sketch : this.sketch.framed(this.box, box),
    );
  }

  /** Dragging out a new selection. A click leaves the one that is there. */
  private framing(at: Point): Gesture {
    return this.pressed(at, new Framing(this.released(), at, at));
  }

  private picking(at: Point): Session {
    return this.with(this.box, this.sketch.picking(at, 5 * this.unit, this.tool.lower()));
  }

  private worded(): boolean {
    return this.sketch.picked().some((mark) => mark.worded());
  }

  /** The number of the handle of the picked mark at the point. Negative if there is none. */
  private handle(at: Point): number {
    const spots = this.sketch
      .picked()
      .reduce<ReadonlyArray<Point>>((_, mark) => mark.handles(), [])
      .map((spot) => spot.distance(at));
    const closest = Math.min(...spots);
    const inside = this.sketch.picked().some((mark) => mark.bounds().holds(at));
    // On a small mark the handles are close, and something has to be left to drag it by.
    const reach = inside ? Math.max(this.apart() / 3, 4 * this.unit) : this.reach();
    return closest <= Math.min(reach, this.reach()) ? spots.indexOf(closest) : -1;
  }

  /** The least distance between handles of the picked mark. */
  private apart(): number {
    const spots = this.sketch
      .picked()
      .reduce<ReadonlyArray<Point>>((_, mark) => mark.handles(), []);
    return Math.min(
      ...spots.map((spot, index) =>
        Math.min(...spots.slice(index + 1).map((other) => spot.distance(other))),
      ),
    );
  }

  /** How far from a handle a press still counts as a press on the handle. */
  private reach(): number {
    return 8 * this.unit;
  }

  private outline(ctx: CanvasRenderingContext2D): void {
    const half = 3 * this.unit;
    ctx.save();
    this.dashes(ctx, this.box);
    ctx.fillStyle = '#fff';
    ctx.strokeStyle = '#000';
    GRIPS.forEach((grip) => {
      const spot = grip.spot(this.box);
      ctx.fillRect(spot.x - half, spot.y - half, half * 2, half * 2);
      ctx.strokeRect(spot.x - half, spot.y - half, half * 2, half * 2);
    });
    ctx.restore();
  }

  /**
   * Shows that the mark is picked: its handles, and a line around it if they do not outline it
   * themselves.
   */
  private point(ctx: CanvasRenderingContext2D, mark: Mark): void {
    const spots = mark.handles();
    ctx.save();
    if (spots.length < 2) {
      this.dashes(ctx, mark.bounds().padded(4 * this.unit + mark.tint().times(0.1)));
    }
    ctx.lineWidth = 1.5 * this.unit;
    ctx.fillStyle = '#fff';
    ctx.strokeStyle = '#2f6fdf';
    spots.forEach((spot) => {
      ctx.beginPath();
      ctx.arc(spot.x, spot.y, 5 * this.unit, 0, 2 * Math.PI);
      ctx.fill();
      ctx.stroke();
    });
    ctx.restore();
  }

  private dashes(ctx: CanvasRenderingContext2D, box: Box): void {
    ctx.lineWidth = this.unit;
    ctx.strokeStyle = '#000';
    ctx.beginPath();
    box.trace(ctx);
    ctx.stroke();
    ctx.strokeStyle = '#fff';
    ctx.setLineDash([4 * this.unit, 4 * this.unit]);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}
