/** How bright red, green and blue seem to the eye, as WCAG counts. */
const LIGHT = [0.2126, 0.7152, 0.0722];

/**
 * What to draw with: colour, thickness in screenshot pixels, and opacity. It is never thinner than
 * the least thickness: letters, for example, have to be read.
 */
export class Ink {
  private readonly color: string;
  private readonly width: number;
  private readonly alpha: number;
  private readonly least: number;

  constructor(color: string, width: number, alpha: number, least = 1) {
    this.color = color;
    this.width = width;
    this.alpha = alpha;
    this.least = least;
  }

  /** Makes the canvas draw with this ink. */
  soak(ctx: CanvasRenderingContext2D): void {
    ctx.strokeStyle = this.color;
    ctx.fillStyle = this.color;
    ctx.lineWidth = this.width;
    ctx.globalAlpha = this.alpha;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
  }

  /** The thickness multiplied by the factor. */
  times(factor: number): number {
    return this.width * factor;
  }

  /** The colour in CSS notation. */
  css(): string {
    return this.color;
  }

  /**
   * Black or white, whichever is read on this colour. Three to one is enough for large letters,
   * and white is preferred.
   */
  opposite(): string {
    const light = [1, 3, 5]
      .map((start) => parseInt(this.color.slice(start, start + 2), 16) / 255)
      .map((part) => (part <= 0.04045 ? part / 12.92 : Math.pow((part + 0.055) / 1.055, 2.4)))
      .reduce((sum, part, index) => sum + part * (LIGHT[index] ?? 0), 0);
    return 1.05 / (light + 0.05) >= 3 ? '#ffffff' : '#111111';
  }

  dyed(color: string): Ink {
    return new Ink(color, this.width, this.alpha, this.least);
  }

  thick(width: number): Ink {
    return new Ink(this.color, Math.max(width, this.least), this.alpha, this.least);
  }
}
