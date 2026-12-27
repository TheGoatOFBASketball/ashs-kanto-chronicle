/**
 * Title-screen lettering for the FireRed-style title art. The version subtitle
 * is drawn once into a 240x160-pixel label canvas and kept, so the canvas
 * renderer in scenes.ts can draw it at pixel-art scale with the rest of the
 * title.
 */

let subtitleLabel: HTMLCanvasElement | null = null;

/** FireRed-style version subtitle ("ASH KANTO" / "CHRONICLES") that sits under the logo. */
export function titleSubtitle(): HTMLCanvasElement | null {
  if (subtitleLabel) return subtitleLabel;
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 240;
  c.height = 48;
  const g = c.getContext('2d');
  if (!g) return null;
  const font = '700 13px "Pixelify Sans"';
  const line = (text: string, cx: number, base: number): void => {
    g.save();
    g.translate(cx, base);
    g.transform(1, 0, -0.18, 1, 0, 0);
    g.font = font;
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    g.lineJoin = 'round';
    g.lineCap = 'round';
    g.strokeStyle = '#000000';
    g.lineWidth = 3;
    g.strokeText(text, 0, 0);
    g.fillStyle = '#ffffff';
    g.fillText(text, 0, 0);
    g.restore();
  };
  line('ASH KANTO', 87, 14);
  line('CHRONICLES', 87, 31);
  subtitleLabel = c;
  if (document.fonts && !document.fonts.check(font)) {
    // The pixel font was still loading: draw the label again when it is ready.
    document.fonts.load(font).then(() => { subtitleLabel = null; }).catch(() => {});
  }
  return c;
}
