import { Box } from './box.ts';
import { Fold } from './fold.ts';
import type { Ink } from './ink.ts';
import {
  ENTER,
  ESCAPE,
  LETTER_C,
  LETTER_S,
  LETTER_U,
  LETTER_Z,
  PAD_ENTER,
  TAB,
} from './key.ts';
import { Point } from './point.ts';
import type { Grammar } from './proof.ts';
import { Proof } from './proof.ts';
import type { Ruler } from './ruler.ts';
import type { Part, Typing, Written } from './shape.ts';
import { Wheel, turned } from './thickness.ts';

/** Keys of the editor that work while a text is typed, unless the text needs them itself. */
const PASSED = [
  { key: LETTER_S, needed: (): boolean => false },
  { key: LETTER_U, needed: (): boolean => false },
  {
    key: LETTER_C,
    needed: (field: HTMLTextAreaElement): boolean => field.selectionStart !== field.selectionEnd,
  },
  { key: LETTER_Z, needed: (field: HTMLTextAreaElement): boolean => field.value !== '' },
];

/**
 * The field over the screenshot where a label is typed. It is as large as its text, and stays within
 * the area: near an edge it moves, and a line that is too long is folded.
 * sheet is the element with the screenshot, unit is the number of screenshot pixels in one pixel of
 * the window. grammar finds misspelt words; reads tells whether it can, otherwise the browser does.
 */
export class Entry implements Typing {
  private readonly layer: HTMLElement;
  private readonly sheet: HTMLElement;
  private readonly unit: number;
  private readonly grammar: Grammar;
  private readonly reads: boolean;
  private readonly ruler: Ruler;
  private readonly area: Box;

  constructor(
    layer: HTMLElement,
    sheet: HTMLElement,
    unit: number,
    grammar: Grammar,
    reads: boolean,
    ruler: Ruler,
    area: Box,
  ) {
    this.layer = layer;
    this.sheet = sheet;
    this.unit = unit;
    this.grammar = grammar;
    this.reads = reads;
    this.ruler = ruler;
    this.area = area;
  }

  within(area: Box): Typing {
    return new Entry(
      this.layer,
      this.sheet,
      this.unit,
      this.grammar,
      this.reads,
      this.ruler,
      area,
    );
  }

  /**
   * The typed text. Enter begins a new line; a click elsewhere, Esc, or Enter with Ctrl ends the
   * text. The wheel changes the size of the letters. Tab puts the word offered instead of a
   * misspelt one.
   */
  words(at: Point, ink: Ink, text: string, part: Part): Promise<Written> {
    return new Promise((resolve) => {
      const field = document.createElement('textarea');
      const proof = new Proof(field, this.grammar);
      const wheel = new Wheel();
      let pen = ink;
      let place = at;
      // Removing the field fires blur, so the second call has to be ignored.
      let open = true;
      const fit = (): void => {
        place = this.fit(field, at, pen.times(1));
        proof.show();
      };
      const finish = (): void => {
        if (open) {
          open = false;
          document.removeEventListener('mousedown', outside, true);
          document.removeEventListener('wheel', roll, true);
          resolve({
            text: new Fold(
              field.value.replace(/\s+$/, ''),
              this.area.width(),
              pen.times(1),
              this.ruler,
            ).folded(),
            at: place,
            ink: pen,
          });
          proof.close();
          field.remove();
        }
      };
      // Besides blur: a window without the focus does not fire it. A press on the screenshot only
      // ends the text; otherwise it would begin the next one at once.
      const outside = (event: MouseEvent): void => {
        if (event.target === this.sheet) {
          event.stopPropagation();
        }
        if (event.target !== field && !proof.holds(event.target)) {
          finish();
        }
      };
      const roll = (event: WheelEvent): void => {
        event.preventDefault();
        event.stopPropagation();
        pen = pen.thick(turned(pen.times(1 / this.unit), -wheel.notches(event)) * this.unit);
        fit();
      };
      field.className = 'entry';
      field.rows = 1;
      field.wrap = 'off';
      field.spellcheck = !this.reads;
      field.value = text;
      field.style.color = ink.css();
      field.addEventListener('input', fit);
      field.addEventListener('keydown', (event) => {
        const held = event.ctrlKey || event.metaKey;
        const entered = ENTER.struck(event) || PAD_ENTER.struck(event);
        if (held && PASSED.some((one) => one.key.struck(event) && !one.needed(field))) {
          // The text is ended, and the key goes on to the editor.
          finish();
          return;
        }
        event.stopPropagation();
        if (ESCAPE.struck(event) || (held && entered)) {
          event.preventDefault();
          finish();
        } else if (TAB.struck(event) && proof.accept()) {
          event.preventDefault();
        }
      });
      // The menu of the system corrects spelling. The window itself has no menu.
      field.addEventListener('contextmenu', (event) => event.stopPropagation());
      // The field keeps the focus while a menu is open or another window is in front.
      field.addEventListener('blur', () => {
        if (document.activeElement !== field) {
          finish();
        }
      });
      document.addEventListener('mousedown', outside, true);
      document.addEventListener('wheel', roll, { capture: true, passive: false });
      this.layer.appendChild(field);
      proof.open(this.layer);
      fit();
      field.focus();
      field.setSelectionRange(part.from, part.to);
    });
  }

  /**
   * Makes the field as large as its text with letters of the given size, and puts it at the point,
   * or as close to it as the area allows. The result is where the text begins.
   */
  private fit(field: HTMLTextAreaElement, at: Point, size: number): Point {
    const most = this.area.width();
    const long = Math.max(
      ...field.value.split('\n').map((line) => this.ruler.width(line, size)),
    );
    const style = field.style;
    style.fontSize = `${size / this.unit}px`;
    style.whiteSpace = long > most ? 'pre-wrap' : 'pre';
    // Behind the last letter there is room for the next one.
    style.width = `${(long > most ? most : long + size) / this.unit}px`;
    style.height = '0';
    style.height = `${field.scrollHeight}px`;
    const text = new Point(
      Math.min(long, most),
      Math.min(field.scrollHeight * this.unit, this.area.height()),
    );
    const box = new Box(at, at.plus(text)).inside(this.area);
    style.left = `${box.left() / this.unit}px`;
    style.top = `${box.top() / this.unit}px`;
    return new Point(Math.round(box.left()), Math.round(box.top()));
  }
}
