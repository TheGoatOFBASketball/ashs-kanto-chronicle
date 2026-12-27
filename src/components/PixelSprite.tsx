import { useEffect, useRef } from 'react';
import { drawCreature } from '../game/pixels';

interface Props {
  speciesId: string;
  size?: number;
  flip?: boolean;
  className?: string;
  title?: string;
}

/** A crisp, self-contained creature portrait rendered from the pixel grid. */
export function PixelSprite({ speciesId, size = 64, flip = false, className, title }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    c.width = 72;
    c.height = 72;
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, 72, 72);
    drawCreature(ctx, speciesId, 36, 68, 4, { flip });
  }, [speciesId, flip]);
  return (
    <canvas
      ref={ref}
      width={72}
      height={72}
      className={`pixel-sprite ${className ?? ''}`}
      style={{ width: size, height: size }}
      role="img"
      aria-label={title ?? speciesId}
    />
  );
}
