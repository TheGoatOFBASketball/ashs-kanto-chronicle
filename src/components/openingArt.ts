/**
 * Real FireRed opening art (extracted from the Game Boy Advance graphics and
 * rendered to PNG). Used only by the FireRed-style opening:
 * intro film scenes 1-3 (src/intro.c), the Pikachu guide and Oak's speech
 * (src/oak_speech.c).
 */
import s1Bg from '../assets/opening/s1-bg.png';
import s1Grass from '../assets/opening/s1-grass.png';
import s2Bg from '../assets/opening/s2-bg.png';
import s2Plants from '../assets/opening/s2-plants.png';
import s2GengarClose from '../assets/opening/s2-gengar-close.png';
import s2NidorinoClose from '../assets/opening/s2-nidorino-close.png';
import s2Gengar from '../assets/opening/s2-gengar.png';
import s2Nidorino from '../assets/opening/s2-nidorino.png';
import s3Bg from '../assets/opening/s3-bg.png';
import s3GengarBg from '../assets/opening/s3-gengar-bg.png';
import s3Nidorino from '../assets/opening/s3-nidorino.png';
import s3GengarTl from '../assets/opening/s3-gengar-tl.png';
import s3GengarTr from '../assets/opening/s3-gengar-tr.png';
import s3GengarBl from '../assets/opening/s3-gengar-bl.png';
import s3GengarBr from '../assets/opening/s3-gengar-br.png';
import s3Grass from '../assets/opening/s3-grass.png';
import s3Swipe from '../assets/opening/s3-swipe.png';
import s3Dust from '../assets/opening/s3-dust.png';
import pikaBg from '../assets/opening/pika-bg.png';
import pikaBody from '../assets/opening/pika-body.png';
import pikaEars from '../assets/opening/pika-ears.png';
import pikaEyes from '../assets/opening/pika-eyes.png';
import platform from '../assets/opening/platform.png';
import oakBg from '../assets/opening/oak-bg.png';
import oakPic from '../assets/opening/oak-pic.png';
import nidoranF from '../assets/opening/nidoran-f.png';
import pokeball from '../assets/opening/pokeball.png';

const OPENING_ART = {
  's1-bg': s1Bg,
  's1-grass': s1Grass,
  's2-bg': s2Bg,
  's2-plants': s2Plants,
  's2-gengar-close': s2GengarClose,
  's2-nidorino-close': s2NidorinoClose,
  's2-gengar': s2Gengar,
  's2-nidorino': s2Nidorino,
  's3-bg': s3Bg,
  's3-gengar-bg': s3GengarBg,
  's3-nidorino': s3Nidorino,
  's3-gengar-tl': s3GengarTl,
  's3-gengar-tr': s3GengarTr,
  's3-gengar-bl': s3GengarBl,
  's3-gengar-br': s3GengarBr,
  's3-grass': s3Grass,
  's3-swipe': s3Swipe,
  's3-dust': s3Dust,
  'pika-bg': pikaBg,
  'pika-body': pikaBody,
  'pika-ears': pikaEars,
  'pika-eyes': pikaEyes,
  platform,
  'oak-bg': oakBg,
  'oak-pic': oakPic,
  'nidoran-f': nidoranF,
  pokeball,
} as const;

export type OpeningArtName = keyof typeof OPENING_ART;
export type OpeningArt = Record<OpeningArtName, HTMLImageElement>;

/** Loads every opening image once; resolves when all of them are decoded. */
export function loadOpeningArt(): Promise<OpeningArt> {
  const names = Object.keys(OPENING_ART) as OpeningArtName[];
  return Promise.all(
    names.map(
      (name) =>
        new Promise<[OpeningArtName, HTMLImageElement]>((resolve, reject) => {
          const img = new Image();
          img.onload = () => resolve([name, img]);
          img.onerror = () => reject(new Error(`Could not load opening art: ${name}`));
          img.src = OPENING_ART[name];
        }),
    ),
  ).then((entries) => Object.fromEntries(entries) as OpeningArt);
}
