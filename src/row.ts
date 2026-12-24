import type { Mark } from './shape.ts';

/** Marks in the order they have been made. The numbers among them follow one another. */
export class Row {
  private readonly marks: ReadonlyArray<Mark>;

  constructor(marks: ReadonlyArray<Mark>) {
    this.marks = marks;
  }

  /** The number that comes next: after the last one, or the first. */
  next(): number {
    return this.marks.reduce(
      (next, mark) => mark.numbers().reduce((_, own) => own + 1, next),
      1,
    );
  }

  /**
   * The marks without the one at the index. If it was a number, the ones that go on from it step
   * back, so that no number is missing. A row that a person has begun anew stays as it is, and so
   * does one where the mark before shows the same number.
   */
  without(index: number): ReadonlyArray<Mark> {
    const twin = this.marks
      .slice(0, index)
      .reduce<ReadonlyArray<number>>(
        (last, mark) => (mark.numbers().length > 0 ? mark.numbers() : last),
        [],
      );
    let before = this.marks
      .slice(index, index + 1)
      .reduce<ReadonlyArray<number>>((_, mark) => mark.numbers(), [])
      .filter((number) => twin.indexOf(number) < 0);
    return this.marks
      .slice(0, index)
      .concat(
        this.marks.slice(index + 1).map((mark) => {
          const own = mark.numbers();
          if (own.length === 0) {
            return mark;
          }
          before = own.filter((number) => before.indexOf(number - 1) >= 0);
          return before.reduce((same, number) => same.numbered(number - 1), mark);
        }),
      );
  }
}
