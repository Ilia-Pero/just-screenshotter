import { Arrow } from './arrow.ts';
import { Blur } from './blur.ts';
import { Caption } from './caption.ts';
import { Border, Oval } from './form.ts';
import { Frame } from './frame.ts';
import { ICONS } from './icons.ts';
import { Numeral } from './numeral.ts';
import type { Ruler } from './ruler.ts';
import { Segment } from './segment.ts';
import type { Shot } from './shot.ts';
import { Stroke } from './stroke.ts';
import type { Tool } from './tool.ts';
import { Brush, Crayon, Quill, Undercoat } from './tool.ts';
import type { Words } from './words.ts';

/** A drawing tool as the panel shows it. */
export interface Choice {
  readonly title: keyof Words;
  readonly icon: string;
  readonly tool: Tool;
}

/** The smallest letters that can be read, in pixels of the window. */
const LETTERS = 8;

/** The weakest blur: with a weaker one, letters of the usual sizes can be made out. */
const HAZE = 12;

/** Drawing tools. unit is the number of screenshot pixels in one pixel of the window. */
export function brushes(unit: number, ruler: Ruler, shot: Shot): ReadonlyArray<Choice> {
  const thin = 3 * unit;
  return [
    {
      title: 'pencil',
      icon: ICONS.pencil,
      tool: new Crayon(new Brush(thin, 1, (at, ink) => new Stroke([at], ink))),
    },
    {
      title: 'line',
      icon: ICONS.line,
      tool: new Brush(thin, 1, (at, ink) => new Segment(at, at, ink)),
    },
    {
      title: 'arrow',
      icon: ICONS.arrow,
      tool: new Brush(thin, 1, (at, ink) => new Arrow(at, at, ink)),
    },
    {
      title: 'frame',
      icon: ICONS.frame,
      tool: new Brush(thin, 1, (at, ink) => new Frame(at, at, ink, new Border())),
    },
    {
      title: 'oval',
      icon: ICONS.oval,
      tool: new Brush(thin, 1, (at, ink) => new Frame(at, at, ink, new Oval())),
    },
    {
      title: 'marker',
      icon: ICONS.marker,
      tool: new Crayon(new Brush(16 * unit, 0.4, (at, ink) => new Stroke([at], ink))),
    },
    {
      title: 'text',
      icon: ICONS.text,
      tool: new Quill(
        new Brush(18 * unit, 1, (at, ink) => new Caption(at, ink, ruler), LETTERS * unit),
      ),
    },
    {
      title: 'number',
      icon: ICONS.number,
      tool: new Brush(
        16 * unit,
        1,
        (at, ink, number) => new Numeral(at, number, ink, ruler),
        LETTERS * unit,
      ),
    },
    {
      title: 'blur',
      icon: ICONS.blur,
      tool: new Undercoat(
        new Brush(20 * unit, 1, (at, ink) => new Blur(at, at, ink, shot), HAZE * unit),
      ),
    },
  ];
}
