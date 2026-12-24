/** Letters of the alphabets that dictionaries know: Latin, Greek, Cyrillic and Hebrew. */
const LETTERS = 'A-Za-z\\u00c0-\\u00d6\\u00d8-\\u00f6\\u00f8-\\u024f\\u0370-\\u03ff\\u0400-\\u052f\\u05d0-\\u05ea';

/** A word, and the signs that may be inside it. */
const WORD = `[${LETTERS}]+(?:['’-][${LETTERS}]+)*`;

/** Addresses, names of files, codes and versions: what is written there is not words. */
const CODE = /[\d@_\\/=<>{}[\]]|[^.…]\.[^.…]/;

/** A word of a text and its place there. */
export interface Word {
  readonly text: string;
  readonly from: number;
  readonly to: number;
}

/** A text as a person writes it. */
export class Prose {
  private readonly text: string;

  constructor(text: string) {
    this.text = text;
  }

  /** The words that can be looked up in a dictionary. Abbreviations and coined names are left out. */
  words(): ReadonlyArray<Word> {
    return this.found(new RegExp('\\S+', 'g'), this.text, 0)
      .filter((piece) => !CODE.test(piece.text))
      .reduce<ReadonlyArray<Word>>(
        (words, piece) => words.concat(this.found(new RegExp(WORD, 'g'), piece.text, piece.from)),
        [],
      )
      .filter(
        (word) => word.text.length > 1 && !this.capital(word.text) && !this.coined(word.text),
      );
  }

  /** True if all letters are capitals. Hebrew has none. */
  private capital(word: string): boolean {
    return word === word.toUpperCase() && word !== word.toLowerCase();
  }

  /** True for a name such as GitHub: it has a capital inside. */
  private coined(word: string): boolean {
    return word
      .split(/['’-]/)
      .map((part) => part.slice(1))
      .some((rest) => rest !== rest.toLowerCase());
  }

  private found(pattern: RegExp, text: string, start: number): ReadonlyArray<Word> {
    const words: Word[] = [];
    text.replace(pattern, (match: string, at: number) => {
      words.push({ text: match, from: start + at, to: start + at + match.length });
      return match;
    });
    return words;
  }
}
