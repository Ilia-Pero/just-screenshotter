import type { Ruler } from './ruler.ts';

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
    if (this.fits(line)) {
      return [line];
    }
    const most = this.most(line);
    // The space where a line ends is not a part of any line, while a hyphen stays.
    const space = line.slice(0, most + 1).lastIndexOf(' ');
    const hyphen = line.slice(0, most).lastIndexOf('-') + 1;
    const word = Math.max(space, hyphen);
    const end = word > 0 ? word : most;
    const rest = line.slice(word > 0 && space > hyphen ? end + 1 : end);
    return [line.slice(0, end)].concat(rest === '' ? [] : this.lines(rest));
  }

  /** How many letters of the line fit, at least one. */
  private most(line: string): number {
    let count = 1;
    while (count < line.length && this.fits(line.slice(0, count + 1))) {
      count += 1;
    }
    return count;
  }

  private fits(line: string): boolean {
    return this.ruler.width(line, this.size) <= this.width;
  }
}
