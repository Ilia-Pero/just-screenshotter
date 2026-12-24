/** The size of the picture and its middle, in pixels of the window. */
const SIZE = 32;
const MIDDLE = 16;

/** How far the lines go from the middle. */
const ARM = 14;

/**
 * The crosshair: white lines with a black edge, seen on any background. The one of Windows inverts
 * what is under it, and on the grey of a shaded white page almost nothing is left of it.
 */
export class Aim {
  /** The value for the style. If the browser takes no pictures there, its own crosshair. */
  css(): Promise<string> {
    return Promise.all([this.address(1), this.address(2)])
      .then((pictures) => {
        const set = pictures.map((address, index) => `url("${address}") ${index + 1}x`).join(', ');
        return this.accepted(`-webkit-image-set(${set}) ${MIDDLE} ${MIDDLE}, crosshair`);
      })
      .catch(() => 'crosshair');
  }

  /** A style ignores a value it does not know. */
  private accepted(value: string): string {
    const probe = document.createElement('div').style;
    probe.cursor = value;
    return probe.cursor === '' ? 'crosshair' : value;
  }

  /** The address of the picture for a screen with so many pixels in one pixel of the window. */
  private address(scale: number): Promise<string> {
    const canvas = document.createElement('canvas');
    canvas.width = SIZE * scale;
    canvas.height = SIZE * scale;
    const ctx = canvas.getContext('2d');
    if (ctx === null) {
      return Promise.reject(new Error('There is no canvas for the crosshair'));
    }
    ctx.scale(scale, scale);
    this.cross(ctx, '#000000', 1);
    this.cross(ctx, '#ffffff', 0);
    return new Promise((resolve, reject) => {
      canvas.toBlob((png) => {
        if (png === null) {
          reject(new Error('The crosshair has not been drawn'));
        } else {
          resolve(URL.createObjectURL(png));
        }
      });
    });
  }

  /** Two lines one pixel wide, with an edge around them. */
  private cross(ctx: CanvasRenderingContext2D, color: string, edge: number): void {
    const from = MIDDLE - ARM - edge;
    const long = 2 * (ARM + edge) + 1;
    const wide = 1 + 2 * edge;
    ctx.fillStyle = color;
    ctx.fillRect(from, MIDDLE - edge, long, wide);
    ctx.fillRect(MIDDLE - edge, from, wide, long);
  }
}
