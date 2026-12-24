import { button, connected, element } from './elements.ts';
import type { Word } from './prose.ts';
import { Prose } from './prose.ts';

/** A misspelt word, and the words it may have been meant to be, the likeliest first. */
export interface Mistake {
  readonly word: string;
  readonly better: ReadonlyArray<string>;
}

/** Something that knows how words are written. */
export interface Grammar {
  /** Those of the words that are misspelt. */
  mistakes(words: ReadonlyArray<string>): Promise<ReadonlyArray<Mistake>>;
}

/**
 * How long a person has to stop typing before the words are looked up, in milliseconds. The word at
 * the caret waits longer: it may not be finished.
 */
const PAUSE = 400;
const LONGER = 1000;

/** How many words are offered instead of a misspelt one. */
const OFFERS = 5;

/** How many words are looked up at once. */
const PORTION = 10;

/** The space between the field and the offers, in pixels of the window. */
const GAP = 6;

/**
 * Proofreading of a field: misspelt words are marked, and a click on a word offered below puts it
 * into the text. A field cannot mark its own words, so under it lies a sheet with the same text,
 * where only the marks are seen.
 */
export class Proof {
  private readonly field: HTMLTextAreaElement;
  private readonly grammar: Grammar;
  private readonly sheet = element('div', 'entry proof');
  private readonly offers = element('div', 'offers');
  /** The mistakes among the words that have been looked up. A right word has none. */
  private readonly known = new Map<string, ReadonlyArray<Mistake>>();
  private pause = 0;

  constructor(field: HTMLTextAreaElement, grammar: Grammar) {
    this.field = field;
    this.grammar = grammar;
  }

  /** Puts the sheet under the field, which is in the layer already, and looks the words up. */
  open(layer: HTMLElement): void {
    this.sheet.setAttribute('aria-hidden', 'true');
    // The field has to keep the focus while a word is chosen.
    this.offers.addEventListener('mousedown', (event) => event.preventDefault());
    layer.insertBefore(this.sheet, this.field);
    layer.appendChild(this.offers);
    this.field.addEventListener('input', () => {
      window.clearTimeout(this.pause);
      this.pause = window.setTimeout(() => {
        this.look(this.settled());
        this.pause = window.setTimeout(() => this.look(this.words()), LONGER - PAUSE);
      }, PAUSE);
    });
    this.field.addEventListener('scroll', () => this.follow());
    ['keyup', 'mouseup'].forEach((name) =>
      this.field.addEventListener(name, () => this.offer()),
    );
    this.look(this.words());
  }

  close(): void {
    window.clearTimeout(this.pause);
    this.sheet.remove();
    this.offers.remove();
  }

  /** True if the element belongs to the offers: a press on them does not end the text. */
  holds(target: EventTarget | null): boolean {
    return target instanceof Node && this.offers.contains(target);
  }

  /** Puts the likeliest word into the text. False if there is nothing to offer. */
  accept(): boolean {
    const now = this.now();
    now.forEach((word) =>
      this.better(word)
        .slice(0, 1)
        .forEach((better) => this.put(word, better)),
    );
    return now.length > 0;
  }

  /** Shows the marks and the offers where the field is now. */
  show(): void {
    const text = this.field.value;
    this.sheet.style.cssText = this.field.style.cssText;
    this.sheet.textContent = '';
    const end = this.wrong().reduce((start, word) => {
      const mark = element('mark', '');
      mark.textContent = word.text;
      this.sheet.appendChild(document.createTextNode(text.slice(start, word.from)));
      this.sheet.appendChild(mark);
      return word.to;
    }, 0);
    this.sheet.appendChild(document.createTextNode(text.slice(end)));
    this.follow();
    this.offer();
  }

  private words(): ReadonlyArray<Word> {
    return new Prose(this.field.value).words();
  }

  /** The words except the one that is being typed. */
  private settled(): ReadonlyArray<Word> {
    const caret = this.field.selectionEnd;
    return this.words().filter((word) => caret <= word.from || caret > word.to);
  }

  /** Looks up those of the words that are not known and not asked about yet. */
  private look(all: ReadonlyArray<Word>): void {
    const words = all
      .map((word) => word.text)
      .filter((word, index, texts) => !this.known.has(word) && texts.indexOf(word) === index);
    // Until the answer comes, a word counts as right, and nobody asks about it again.
    words.forEach((word) => this.known.set(word, []));
    this.ask(words);
  }

  /** Asks about a few words at a time: many of them would keep the system busy for long. */
  private ask(words: ReadonlyArray<string>): void {
    const few = words.slice(0, PORTION);
    if (few.length > 0 && this.sheet.parentNode !== null) {
      this.grammar
        .mistakes(few)
        .then((mistakes) => {
          mistakes.forEach((mistake) => this.known.set(mistake.word, [mistake]));
          if (mistakes.length > 0) {
            this.show();
          }
          this.ask(words.slice(PORTION));
        })
        .catch(() => {
          // The text is not worse for that.
          words.forEach((word) => this.known.delete(word));
        });
    }
  }

  private wrong(): ReadonlyArray<Word> {
    return this.words()
      .filter((word) => (this.known.get(word.text) ?? []).length > 0);
  }

  private better(word: Word): ReadonlyArray<string> {
    return (this.known.get(word.text) ?? [])
      .reduce<ReadonlyArray<string>>((_, mistake) => mistake.better, [])
      .slice(0, OFFERS);
  }

  /** The misspelt word closest to the caret, or nothing. */
  private now(): ReadonlyArray<Word> {
    const caret = this.field.selectionEnd;
    const far = (word: Word): number => Math.max(word.from - caret, caret - word.to, 0);
    return this.wrong()
      .filter((word) => this.better(word).length > 0)
      .reduce<ReadonlyArray<Word>>(
        (closest, word) => (closest.some((one) => far(one) <= far(word)) ? closest : [word]),
        [],
      );
  }

  /** Offers better words for the misspelt one at the caret. */
  private offer(): void {
    const marks = Array.from(this.sheet.children);
    const wrong = this.wrong();
    const now = this.now();
    this.offers.textContent = '';
    this.offers.classList.toggle('open', now.length > 0);
    now.forEach((word) => {
      this.better(word).forEach((better) => {
        const key = connected(button(''), () => this.put(word, better));
        key.textContent = better;
        this.offers.appendChild(key);
      });
      wrong.forEach((one, index) => {
        const mark = marks[index];
        if (mark !== undefined) {
          mark.classList.toggle('now', one.from === word.from);
          if (one.from === word.from) {
            this.place(mark.getBoundingClientRect().left);
          }
        }
      });
    });
  }

  /** Puts the offers below the field, or above it if there is no room. */
  private place(left: number): void {
    const field = this.field.getBoundingClientRect();
    const page = document.documentElement;
    const fits = field.bottom + GAP + this.offers.offsetHeight <= page.clientHeight;
    const top = fits ? field.bottom + GAP : field.top - GAP - this.offers.offsetHeight;
    const right = page.clientWidth - this.offers.offsetWidth;
    const start = Math.max(Math.min(Math.max(left, field.left), right), 0);
    this.offers.style.left = `${start + window.pageXOffset}px`;
    this.offers.style.top = `${Math.max(top, 0) + window.pageYOffset}px`;
  }

  /** Puts the better word instead of the misspelt one. The caret stays where it was in the text. */
  private put(word: Word, better: string): void {
    const caret = this.field.selectionEnd;
    this.field.setSelectionRange(word.from, word.to);
    // Only so can the person undo it with Ctrl+Z.
    if (!document.execCommand('insertText', false, better)) {
      this.field.setRangeText(better);
      this.field.dispatchEvent(new Event('input'));
    }
    const after =
      caret <= word.from
        ? caret
        : Math.max(caret, word.to) + better.length - word.text.length;
    this.field.setSelectionRange(after, after);
    this.offer();
  }

  /** A long line is scrolled inside the field, and the sheet has to follow it. */
  private follow(): void {
    this.sheet.scrollLeft = this.field.scrollLeft;
    this.sheet.scrollTop = this.field.scrollTop;
  }
}
