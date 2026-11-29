// Bygger Sammys poser som SVG av gemensamma delar, så att han ser likadan ut i alla poser.
// Förlaga: Sammy är en guldröd engelsk cockerspanielvalp med långa lockiga öron,
// mörka ögon, svart nos och ljusare krämfärgad päls på bröst och nos.
//
// Kör: node scripts/build-sammy.mjs  → public/characters/sammy/<pose>[-jul].svg

import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'characters', 'sammy');

const C = {
  fur: '#DB914C',
  furLight: '#E9AC68',
  furDark: '#C27434',
  haunch: '#CC7F3E',
  ear: '#B9692D',
  earDark: '#9A5424',
  curl: '#8C4A1E',
  cream: '#F4D6A8',
  creamDark: '#E7B67C',
  eye: '#2A1608',
  iris: '#4A2810',
  nose: '#1C1310',
  mouth: '#5A3418',
  tongue: '#EF7F8A',
  blush: '#F29C8C',
  hat: '#D62828',
  hatDark: '#A81D1D',
  snow: '#F7F3EA',
};

const defs = `
  <defs>
    <linearGradient id="fur" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${C.furLight}"/><stop offset="1" stop-color="${C.furDark}"/>
    </linearGradient>
    <linearGradient id="ear" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${C.ear}"/><stop offset="1" stop-color="${C.earDark}"/>
    </linearGradient>
    <radialGradient id="muzzle" cx="0.5" cy="0.35" r="0.7">
      <stop offset="0" stop-color="#FAE6C6"/><stop offset="1" stop-color="${C.creamDark}"/>
    </radialGradient>
  </defs>`;

// ---------- Huvudet (lokala koordinater, huvudets mitt i 0,0) ----------

function ear(side, style) {
  const s = side === 'left' ? 1 : -1;
  // öronen roteras runt fästet vid tinningen
  const angle = { down: 0, flap: 36, back: 14 }[style] * s;
  const curls = `
    <path d="M-112 40 q 12 14 0 28 q -12 14 0 28 q 12 14 0 28" stroke="${C.curl}" stroke-width="4" fill="none" opacity="0.55" stroke-linecap="round"/>
    <path d="M-86 24 q 10 12 0 24 q -10 12 0 24 q 10 12 0 24 q -10 12 0 22" stroke="${C.curl}" stroke-width="4" fill="none" opacity="0.45" stroke-linecap="round"/>`;
  return `
    <g transform="scale(${s},1) rotate(${angle * s} -60 -55)">
      <path d="M-60 -64 C -112 -54 -134 0 -136 60 C -138 112 -130 150 -118 172 q 12 14 24 2 q 12 14 24 0 q 12 12 24 -6 C -50 126 -42 40 -48 -32 Z" fill="url(#ear)"/>
      ${curls}
    </g>`;
}

function eyes(style) {
  const one = (x) => {
    switch (style) {
      case 'happy':
        return `<path d="M${x - 19} -8 q 19 -22 38 0" stroke="${C.eye}" stroke-width="7" fill="none" stroke-linecap="round"/>`;
      case 'closed':
        return `<path d="M${x - 18} -12 q 18 14 36 0" stroke="${C.eye}" stroke-width="6" fill="none" stroke-linecap="round"/>`;
      case 'scared':
        return `
          <ellipse cx="${x}" cy="-14" rx="22" ry="26" fill="#fff"/>
          <ellipse cx="${x}" cy="-18" rx="13" ry="15" fill="${C.eye}"/>
          <circle cx="${x + 4}" cy="-23" r="5" fill="#fff"/>`;
      case 'sniff':
        return `
          <ellipse cx="${x}" cy="-10" rx="19" ry="20" fill="${C.eye}"/>
          <path d="M${x - 22} -12 Q ${x} -40 ${x + 22} -12 Z" fill="${C.fur}"/>
          <path d="M${x - 20} -12 q 20 6 40 0" stroke="${C.furDark}" stroke-width="4" fill="none" stroke-linecap="round"/>`;
      default:
        return `
          <ellipse cx="${x}" cy="-12" rx="20" ry="22" fill="${C.eye}"/>
          <ellipse cx="${x}" cy="-10" rx="14" ry="16" fill="${C.iris}"/>
          <ellipse cx="${x}" cy="-9" rx="9" ry="11" fill="${C.eye}"/>
          <circle cx="${x + 6}" cy="-20" r="7" fill="#fff"/>
          <circle cx="${x - 7}" cy="-3" r="3" fill="#fff" opacity="0.8"/>`;
    }
  };
  const brows =
    style === 'scared'
      ? `<path d="M-66 -46 L -26 -60" stroke="${C.furDark}" stroke-width="7" stroke-linecap="round"/>
         <path d="M66 -46 L 26 -60" stroke="${C.furDark}" stroke-width="7" stroke-linecap="round"/>`
      : `<path d="M-64 -42 q 20 -14 40 -4" stroke="${C.furDark}" stroke-width="7" fill="none" stroke-linecap="round"/>
         <path d="M64 -42 q -20 -14 -40 -4" stroke="${C.furDark}" stroke-width="7" fill="none" stroke-linecap="round"/>`;
  return brows + one(-42) + one(42);
}

function mouth(style) {
  const line = `<path d="M0 50 v 10" stroke="${C.mouth}" stroke-width="4" stroke-linecap="round"/>`;
  switch (style) {
    case 'open':
      return `${line}
        <path d="M-32 60 q 32 12 64 0 q -6 44 -32 44 q -26 0 -32 -44 Z" fill="#5A1E14"/>
        <path d="M-15 82 q 15 -12 30 0 q 0 28 -15 28 q -15 0 -15 -28 Z" fill="${C.tongue}"/>
        <path d="M0 84 v 16" stroke="#D0606C" stroke-width="2.5" stroke-linecap="round"/>`;
    case 'worried':
      return `${line}<path d="M-18 74 q 9 -9 18 0 q 9 9 18 0" stroke="${C.mouth}" stroke-width="4" fill="none" stroke-linecap="round"/>`;
    case 'sleep':
      return `${line}<path d="M-12 64 q 12 7 24 0" stroke="${C.mouth}" stroke-width="4" fill="none" stroke-linecap="round"/>`;
    default:
      return `${line}<path d="M0 60 q -16 14 -32 2 M0 60 q 16 14 32 2" stroke="${C.mouth}" stroke-width="4" fill="none" stroke-linecap="round"/>`;
  }
}

const hat = `
  <g>
    <path d="M-92 -74 C -62 -150 40 -176 124 -152 C 104 -118 96 -92 96 -66 Z" fill="${C.hat}"/>
    <path d="M30 -150 C 70 -160 104 -158 124 -152 C 110 -128 100 -104 98 -84 C 90 -110 70 -136 30 -150 Z" fill="${C.hatDark}" opacity="0.5"/>
    <rect x="-108" y="-92" width="212" height="36" rx="18" fill="${C.snow}" transform="rotate(-6 0 -74)"/>
    <circle cx="128" cy="-154" r="21" fill="${C.snow}"/>
  </g>`;

function head({ eyeStyle = 'normal', mouthStyle = 'smile', earStyle = 'down', withHat = false } = {}) {
  return `
    <path d="M0 -118 C 72 -118 104 -62 98 2 C 92 62 52 100 0 100 C -52 100 -92 62 -98 2 C -104 -62 -72 -118 0 -118 Z" fill="url(#fur)"/>
    <path d="M-34 -110 q 10 -24 24 -6 q 10 -22 22 -2 q 14 -18 20 8 q -30 -10 -66 0 Z" fill="${C.furLight}"/>
    <path d="M-26 -96 q 26 -12 52 0" stroke="${C.furDark}" stroke-width="3" fill="none" opacity="0.4"/>
    ${ear('left', earStyle)}
    ${ear('right', earStyle)}
    <ellipse cx="0" cy="48" rx="54" ry="42" fill="url(#muzzle)"/>
    <ellipse cx="-60" cy="38" rx="14" ry="8" fill="${C.blush}" opacity="0.35"/>
    <ellipse cx="60" cy="38" rx="14" ry="8" fill="${C.blush}" opacity="0.35"/>
    ${eyes(eyeStyle)}
    <circle cx="-26" cy="50" r="2.2" fill="#9A6A40"/><circle cx="-34" cy="42" r="2.2" fill="#9A6A40"/>
    <circle cx="26" cy="50" r="2.2" fill="#9A6A40"/><circle cx="34" cy="42" r="2.2" fill="#9A6A40"/>
    ${mouth(mouthStyle)}
    <path d="M-26 22 C -26 6 26 6 26 22 C 26 40 12 50 0 50 C -12 50 -26 40 -26 22 Z" fill="${C.nose}"/>
    <ellipse cx="-8" cy="16" rx="9" ry="5" fill="#fff" opacity="0.35"/>
    ${withHat ? hat : ''}`;
}

// ---------- Kroppar (världskoordinater, 512 × 640, fötterna nere vid ~625) ----------

const chestCurls = `
  <path d="M226 470 q 10 10 0 20 M286 470 q -10 10 0 20 M240 510 q 10 10 0 20 M272 510 q -10 10 0 20 M256 540 q 8 8 0 16"
        stroke="${C.creamDark}" stroke-width="4" fill="none" stroke-linecap="round"/>`;

function frontLeg(x, raised = false) {
  const leg = `
    <path d="M${x - 20} 470 C ${x - 26} 530 ${x - 26} 585 ${x - 18} 612 L ${x + 20} 612 C ${x + 24} 585 ${x + 22} 530 ${x + 16} 476 Z" fill="${C.fur}"/>
    <path d="M${x - 22} 560 q -8 20 -2 44 M${x + 20} 560 q 8 20 2 44" stroke="${C.furDark}" stroke-width="3" fill="none" opacity="0.5"/>
    <ellipse cx="${x}" cy="614" rx="31" ry="16" fill="${C.creamDark}"/>
    <path d="M${x - 10} 606 v 14 M${x + 10} 606 v 14" stroke="${C.ear}" stroke-width="3" stroke-linecap="round"/>`;
  return raised ? `<g transform="rotate(62 ${x} 478)">${leg}</g>` : leg;
}

function sittingBody({ raisedPaw = false, tail = 'down' } = {}) {
  const tails = {
    down: `<path d="M368 586 C 420 590 448 560 440 520 C 432 540 412 560 380 562 Z" fill="url(#ear)"/>
           <path d="M392 572 q 14 -4 26 -18 M404 560 q 12 -6 22 -22" stroke="${C.curl}" stroke-width="3" fill="none" opacity="0.5"/>`,
    up: `<path d="M360 560 C 420 560 452 500 432 440 C 424 480 404 520 366 530 Z" fill="url(#ear)"/>
         <path d="M394 532 q 18 -12 26 -40 M408 512 q 10 -14 14 -36" stroke="${C.curl}" stroke-width="3" fill="none" opacity="0.5"/>`,
    none: '',
  };
  return `
    ${tails[tail]}
    <path d="M136 604 C 118 520 150 412 256 396 C 362 412 394 520 376 604 Z" fill="url(#fur)"/>
    <ellipse cx="158" cy="578" rx="56" ry="46" fill="${C.haunch}"/>
    <ellipse cx="354" cy="578" rx="56" ry="46" fill="${C.haunch}"/>
    <ellipse cx="142" cy="618" rx="34" ry="13" fill="${C.creamDark}"/>
    <ellipse cx="370" cy="618" rx="34" ry="13" fill="${C.creamDark}"/>
    <path d="M196 418 C 226 470 286 470 316 418 C 326 486 304 548 256 566 C 208 548 186 486 196 418 Z" fill="${C.cream}"/>
    ${chestCurls}
    ${frontLeg(222, raisedPaw)}
    ${frontLeg(290)}`;
}

const lyingBody = `
  <path d="M436 596 C 476 606 486 630 444 634 C 414 636 394 630 382 626 Z" fill="url(#ear)"/>
  <path d="M112 602 C 104 540 168 496 286 496 C 398 496 452 540 444 594 C 440 618 404 628 300 628 L 152 628 C 124 628 114 618 112 602 Z" fill="url(#fur)"/>
  <ellipse cx="378" cy="578" rx="72" ry="46" fill="${C.haunch}"/>
  <path d="M200 520 q 60 -14 120 0" stroke="${C.furDark}" stroke-width="3" fill="none" opacity="0.35"/>
  <ellipse cx="150" cy="620" rx="44" ry="15" fill="${C.creamDark}"/>
  <ellipse cx="236" cy="622" rx="44" ry="15" fill="${C.creamDark}"/>`;

const zzz = `
  <g font-family="Arial Rounded MT Bold, Arial, sans-serif" font-weight="700" fill="#6B8CC7" stroke="#fff" stroke-width="3" paint-order="stroke">
    <text x="300" y="420" font-size="48">Z</text>
    <text x="344" y="372" font-size="38">z</text>
    <text x="378" y="334" font-size="30">z</text>
  </g>`;

const sniffLines = `
  <g stroke="#7A5030" stroke-width="4" fill="none" stroke-linecap="round" opacity="0.75">
    <path d="M150 388 q 8 -8 16 0 q 8 8 16 0"/><path d="M140 412 q 8 -8 16 0 q 8 8 16 0"/>
    <path d="M330 388 q 8 -8 16 0 q 8 8 16 0"/><path d="M340 412 q 8 -8 16 0 q 8 8 16 0"/>
  </g>`;

const sweat = `<path d="M404 236 q 14 22 0 30 q -14 -8 0 -30 Z" fill="#9BD1F5" stroke="#fff" stroke-width="2"/>`;

const sparkles = `
  <g fill="#F2C14E">
    <path d="M86 300 l 6 16 l 16 6 l -16 6 l -6 16 l -6 -16 l -16 -6 l 16 -6 Z"/>
    <path d="M430 250 l 4 11 l 11 4 l -11 4 l -4 11 l -4 -11 l -11 -4 l 11 -4 Z"/>
  </g>`;

// ---------- Poser ----------

const POSES = {
  sit: (h) => `${sittingBody()}<g transform="translate(256 255)">${head({ withHat: h })}</g>`,
  happy: (h) =>
    `${sparkles}${sittingBody({ raisedPaw: true, tail: 'up' })}<g transform="translate(256 250) rotate(-6)">${head({ eyeStyle: 'happy', mouthStyle: 'open', earStyle: 'flap', withHat: h })}</g>`,
  sniff: (h) =>
    `${sittingBody()}<g transform="translate(256 318) rotate(8) scale(0.96)">${head({ eyeStyle: 'sniff', mouthStyle: 'smile', withHat: h })}</g>${sniffLines}`,
  scared: (h) =>
    `<g transform="translate(256 625) scale(0.94) translate(-256 -625)">${sittingBody({ tail: 'none' })}<g transform="translate(256 270)">${head({ eyeStyle: 'scared', mouthStyle: 'worried', earStyle: 'back', withHat: h })}</g></g>${sweat}`,
  sleep: (h) =>
    `${lyingBody}<g transform="translate(196 478) rotate(-10) scale(0.8)">${head({ eyeStyle: 'closed', mouthStyle: 'sleep', withHat: h })}</g>${zzz}`,
};

mkdirSync(OUT, { recursive: true });
for (const [pose, draw] of Object.entries(POSES)) {
  for (const withHat of [false, true]) {
    const name = `${pose}${withHat ? '-jul' : ''}.svg`;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="640" viewBox="0 0 512 640">${defs}${draw(withHat)}</svg>\n`;
    writeFileSync(join(OUT, name), svg);
    console.log('skrev', name);
  }
}
