import type { Ruler } from './ruler.ts';

/** Chinese, Japanese and Korean signs: a line may end after any of them. */
const SPACELESS = /[\u2e80-\u9fff\uac00-\ud7af\uf900-\ufaff\uff00-\uffef]/;

/** Signs that do not begin a line, and signs that do not end one. */
const CLOSING =
  /[!),.:;?\]}\u2019\u201d\u3001\u3002\u3005\u3009\u300b\u300d\u300f\u3011\u3015\u3041\u3043\u3045\u3047\u3049\u3063\u3083\u3085\u3087\u308e\u30a1\u30a3\u30a5\u30a7\u30a9\u30c3\u30e3\u30e5\u30e7\u30ee\u30fb\u30fc\uff01\uff05\uff09\uff0c\uff0e\uff1a\uff1b\uff1f\uff3d\uff5d]/;
const OPENING = /[([{\u2018\u201c\u3008\u300a\u300c\u300e\u3010\u3014\uff08\uff3b\uff5b]/;

/** What belongs to the sign before it: accents, variants, tones of skin, and the joint of emoji. */
const JOINT = '\u200d';
const ATTACHED =
  /^(?:[\u0300-\u036f]|[\u0591-\u05c7]|\u200d|\ufe0e|\ufe0f|\u20e3|\ud83c[\udffb-\udfff])/;

/** A text that is folded where it does not fit into the width. Letters have the given size. */
export class Fold {
  private readonly text: string;
  private readonly width: number;
  private readonly size: number;
  private readonly ruler: Ruler;

  constructor(text: string, width: number, size: number, ruler: Ruler) {
    this.text = text;
    this.width = width;
    this.size = size;
    this.ruler = ruler;
  }

  /** The text with new lines where it is folded: between words, or inside a word that is too long. */
  folded(): string {
    return this.text
      .split('\n')
      .map((line) => this.lines(line).join('\n'))
      .join('\n');
  }

  private lines(line: string): ReadonlyArray<string> {
    if (line === '' || this.fits(line)) {
      return [line];
    }
    const most = this.most(line);
    // The space where a line ends is not a part of any line.
    const space = line.slice(0, most + 1).lastIndexOf(' ');
    const seam = this.seam(line, most);
    const word = Math.max(space, seam);
    const end = word > 0 ? word : most;
    const rest = line.slice(word > 0 && space >= seam ? end + 1 : end);
    return [line.slice(0, end)].concat(rest === '' ? [] : this.lines(rest));
  }

  /** The last place not beyond the end where a line may be folded without a space, or zero. */
  private seam(line: string, end: number): number {
    let at = end;
    while (at > 0 && !this.parted(line, at)) {
      at -= 1;
    }
    return at;
  }

  /** True after a hyphen, and beside a sign of the scripts that have no spaces between words. */
  private parted(line: string, at: number): boolean {
    const before = line.charAt(at - 1);
    const after = line.charAt(at);
    return (
      (before === '-' && after !== ' ') ||
      ((SPACELESS.test(before) || SPACELESS.test(after)) &&
        before !== ' ' &&
        after !== ' ' &&
        !CLOSING.test(after) &&
        !OPENING.test(before))
    );
  }

  /** How many letters of the line fit, at least one. A sign of several codes is not cut. */
  private most(line: string): number {
    let count = this.sign(line, 0);
    let next = this.sign(line, count);
    while (next > count && this.fits(line.slice(0, next))) {
      count = next;
      next = this.sign(line, count);
    }
    return count;
  }

  /** Where the sign that begins at the place ends. */
  private sign(line: string, from: number): number {
    const code = line.charCodeAt(from);
    let end = Math.min(from + (code >= 0xd800 && code < 0xdc00 ? 2 : 1), line.length);
    while (ATTACHED.test(line.slice(end, end + 2))) {
      const joined = line.charAt(end) === JOINT;
      end = Math.min(end + (line.charAt(end) === '\ud83c' ? 2 : 1), line.length);
      if (joined && end < line.length) {
        end = this.sign(line, end);
      }
    }
    return end;
  }

  private fits(line: string): boolean {
    return this.ruler.width(line, this.size) <= this.width;
  }
}
