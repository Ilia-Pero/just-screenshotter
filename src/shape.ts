import type { Box } from './box.ts';
import type { Ink } from './ink.ts';
import type { Point } from './point.ts';

/** Something that can be put on a canvas. */
export interface Paint {
  paint(ctx: CanvasRenderingContext2D): void;
}

/** Something drawn over the screenshot. */
export interface Shape extends Paint {
  /** True if there is nothing to draw. */
  blank(): boolean;
  /** True if it changes the screenshot itself, and so lies under everything that is drawn on it. */
  lower(): boolean;
}

/** A finished shape. It can be picked later and changed. */
export interface Mark extends Shape {
  /** True if the point is on the mark or within reach of it. */
  touched(at: Point, reach: number): boolean;
  /** The smallest rectangle around the mark. */
  bounds(): Box;
  /** Where the handles are. A mark without handles can be dragged only as a whole. */
  handles(): ReadonlyArray<Point>;
  /**
   * The mark after the handle with the number has been dragged to the point. even tells whether
   * the sides should be equal.
   */
  pulled(handle: number, to: Point, even: boolean): Mark;
  shifted(by: Point): Mark;
  /** What the mark is drawn with. */
  tint(): Ink;
  tinted(ink: Ink): Mark;
  /** True if the mark is a text. */
  worded(): boolean;
  /** The mark with its text typed anew. The point is where a person has pressed to change it. */
  retyped(typing: Typing, at: Point): Promise<Mark>;
  /** The number the mark shows, or nothing. */
  numbers(): ReadonlyArray<number>;
  /** The mark that shows another number, if it shows any. */
  numbered(number: number): Mark;
}

/** A shape that is still being dragged with the mouse. */
export interface Draft extends Shape {
  /** The same shape, stretched to the point. even tells whether its sides should be equal. */
  extended(to: Point, even: boolean): Draft;
  /** The finished shape, once the mouse button is up. */
  settled(typing: Typing): Promise<Mark>;
}

/**
 * What a person has typed, the ink with the size of letters they have chosen, and the place: near
 * an edge the text is moved so that all of it is seen.
 */
export interface Written {
  readonly text: string;
  readonly at: Point;
  readonly ink: Ink;
}

/** A part of a text, from one letter to another. An empty part is the place of the caret. */
export interface Part {
  readonly from: number;
  readonly to: number;
}

/** The place where a person types a label. */
export interface Typing {
  /** The text typed at the point. At first the place holds the given text with its part selected. */
  words(at: Point, ink: Ink, text: string, part: Part): Promise<Written>;
  /** The same place, but the text has to stay within the area. */
  within(area: Box): Typing;
}

/** Nothing at all. */
export class Nothing implements Shape {
  blank(): boolean {
    return true;
  }

  lower(): boolean {
    return false;
  }

  paint(): void {
    // There is nothing to draw.
  }
}
