import { useEffect, useRef } from 'react';
import { monImg, onArtReady } from '../game/gameArt';
import { drawCreature } from '../game/pixels';

interface Props {
  speciesId: string;
  size?: number;
  flip?: boolean;
  className?: string;
  title?: string;
}

/** A crisp creature portrait: the FireRed front sprite, with the pixel-grid drawing as a fallback while it loads. */
export function PixelSprite({ speciesId, size = 64, flip = false, className, title }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    c.width = 128;
    c.height = 128;
    const paint = () => {
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, 128, 128);
      const img = monImg(speciesId, 'front');
      if (img) {
        ctx.save();
        if (flip) {
          ctx.translate(128, 0);
          ctx.scale(-1, 1);
        }
        ctx.drawImage(img, 0, 0, 128, 128);
        ctx.restore();
        return;
      }
      drawCreature(ctx, speciesId, 64, 120, 7, { flip });
    };
    paint();
    return onArtReady(paint);
  }, [speciesId, flip]);
  return (
    <canvas
      ref={ref}
      width={128}
      height={128}
      className={`pixel-sprite ${className ?? ''}`}
      style={{ width: size, height: size }}
      role="img"
      aria-label={title ?? speciesId}
    />
  );
}
