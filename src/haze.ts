import type { Box } from './box.ts';
import type { Shot } from './shot.ts';

/** A canvas of the size, at least one pixel wide and tall. */
function board(width: number, height: number): CanvasRenderingContext2D {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  const ctx = canvas.getContext('2d');
  if (ctx === null) {
    throw new Error('There is no canvas to blur the picture on');
  }
  return ctx;
}

/** The picture of one canvas stretched over another. */
function poured(from: CanvasRenderingContext2D, to: CanvasRenderingContext2D): void {
  to.drawImage(from.canvas, 0, 0, to.canvas.width, to.canvas.height);
}

/**
 * A part of the screenshot that cannot be made out. It is made smaller step by step, twice at a
 * time, until a spot of the given width becomes one pixel, and then larger the same way. What was
 * lost on the way down is not in the picture any more. Filters of the canvas do the same in one
 * line, but Safari has none.
 */
export class Haze {
  private readonly shot: Shot;
  private readonly box: Box;
  private readonly spot: number;

  constructor(shot: Shot, box: Box, spot: number) {
    this.shot = shot;
    this.box = box;
    this.spot = spot;
  }

  paint(ctx: CanvasRenderingContext2D): void {
    const width = this.box.width();
    const height = this.box.height();
    const halves = Math.max(0, Math.floor(Math.log(this.spot) / Math.LN2));
    const first = Math.max(1, this.spot / Math.pow(2, halves));
    const sizes = Array.from({ length: halves + 1 }, (_, step) => first * Math.pow(2, step));
    const boards = sizes.map((size) => board(width / size, height / size));
    boards.forEach((small, step) => {
      const large = boards[step - 1];
      if (large === undefined) {
        small.scale(small.canvas.width / width, small.canvas.height / height);
        small.translate(-this.box.left(), -this.box.top());
        this.shot.paint(small);
        small.setTransform(1, 0, 0, 1, 0, 0);
      } else {
        poured(large, small);
      }
    });
    boards.reduceRight((small, large) => {
      poured(small, large);
      return large;
    });
    boards
      .slice(0, 1)
      .forEach((ready) =>
        ctx.drawImage(ready.canvas, this.box.left(), this.box.top(), width, height),
      );
  }
}
