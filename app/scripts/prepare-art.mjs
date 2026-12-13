// Gör om källbilder (art/<figur>/<pose>.png, t.ex. AI-genererade med transparent bakgrund)
// till lätta WebP-bilder för appen, plus en julvariant med tomteluva.
//
//   npm run art   → public/characters/<figur>/<pose>.webp och <pose>-jul.webp
//                   plus <pose>[-jul].json: var källbilden hamnar i den färdiga bilden,
//                   så att riggen (src/characters/rigs.ts) kan ange punkter i källbildens pixlar.

import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, parse } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const APP = join(dirname(fileURLToPath(import.meta.url)), '..');
const ART = join(APP, 'art');
const OUT = join(APP, 'public', 'characters');
const HEIGHT = 900;
const PAD_TOP = 280; // plats för luvan ovanför huvudet

/**
 * Var luvan sitter per bild, i källbildens pixlar: brättets mitt (x, y), brättets bredd och lutning.
 * Lägg till en rad när en ny pose genereras.
 */
const HAT = {
  'sammy/sit': { x: 668, y: 140, width: 450, rotate: -20 },
};

// Tomteluvan, samma form som i SVG-poserna (scripts/build-sammy.mjs). Brättets mitt är (0, -74).
const HAT_BOX = { x: -115, y: -180, w: 270, h: 135 };
const hatSvg = (px) => `
<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${Math.round((px * HAT_BOX.h) / HAT_BOX.w)}" viewBox="${HAT_BOX.x} ${HAT_BOX.y} ${HAT_BOX.w} ${HAT_BOX.h}">
  <path d="M-92 -74 C -62 -150 40 -176 124 -152 C 104 -118 96 -92 96 -66 Z" fill="#D62828"/>
  <path d="M30 -150 C 70 -160 104 -158 124 -152 C 110 -128 100 -104 98 -84 C 90 -110 70 -136 30 -150 Z" fill="#A81D1D" opacity="0.5"/>
  <rect x="-108" y="-92" width="212" height="36" rx="18" fill="#F7F3EA" transform="rotate(-6 0 -74)"/>
  <circle cx="128" cy="-154" r="21" fill="#F7F3EA"/>
</svg>`;

async function hatLayer({ x, y, width, rotate }) {
  const px = Math.round((width / 212) * HAT_BOX.w); // brättet är 212 enheter brett
  const ph = Math.round((px * HAT_BOX.h) / HAT_BOX.w);
  // Brättets mitt relativt bildens mitt, före rotation.
  const bx = ((0 - HAT_BOX.x) / HAT_BOX.w) * px - px / 2;
  const by = ((-74 - HAT_BOX.y) / HAT_BOX.h) * ph - ph / 2;
  const rotated = await sharp(Buffer.from(hatSvg(px)))
    .rotate(rotate, { background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer({ resolveWithObject: true });
  const a = (rotate * Math.PI) / 180;
  const rx = bx * Math.cos(a) - by * Math.sin(a);
  const ry = bx * Math.sin(a) + by * Math.cos(a);
  return {
    input: rotated.data,
    left: Math.round(x - (rotated.info.width / 2 + rx)),
    top: Math.round(y + PAD_TOP - (rotated.info.height / 2 + ry)),
  };
}

for (const character of readdirSync(ART)) {
  const dir = join(ART, character);
  mkdirSync(join(OUT, character), { recursive: true });
  for (const file of readdirSync(dir).filter((f) => f.endsWith('.png'))) {
    const pose = parse(file).name;
    const src = await sharp(join(dir, file)).metadata();
    const padded = await sharp(join(dir, file))
      .extend({ top: PAD_TOP, background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .png()
      .toBuffer();

    const variants = { '': padded };
    const hat = HAT[`${character}/${pose}`];
    if (hat) variants['-jul'] = await sharp(padded).composite([await hatLayer(hat)]).png().toBuffer();

    for (const [suffix, buffer] of Object.entries(variants)) {
      const out = join(OUT, character, `${pose}${suffix}.webp`);
      const trimmed = await sharp(buffer)
        .trim({ threshold: 1 }) // ta bort tom kant men behåll proportionerna
        .toBuffer({ resolveWithObject: true });
      // Källbildens rektangel i den färdiga bilden, i andelar (0–1) av bredd och höjd.
      const { width: tw, height: th, trimOffsetLeft = 0, trimOffsetTop = 0 } = trimmed.info;
      const meta = {
        source: { width: src.width, height: src.height },
        x: trimOffsetLeft / tw,
        y: (trimOffsetTop + PAD_TOP) / th,
        w: src.width / tw,
        h: src.height / th,
      };
      writeFileSync(join(OUT, character, `${pose}${suffix}.json`), JSON.stringify(meta, null, 2) + '\n');
      const info = await sharp(trimmed.data)
        .resize({ height: HEIGHT, withoutEnlargement: true })
        .webp({ quality: 86, alphaQuality: 90, effort: 6 })
        .toFile(out);
      console.log(`${character}/${pose}${suffix}.webp  ${info.width}×${info.height}  ${Math.round(info.size / 1024)} kB`);
    }
    if (!hat) console.log(`  (ingen luva: lägg till '${character}/${pose}' i HAT)`);
  }
}

if (!existsSync(ART)) console.log('Inga källbilder i art/.');
