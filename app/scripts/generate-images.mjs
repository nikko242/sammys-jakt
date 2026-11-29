// Genererar tecknade bilder av Sammy med ElevenLabs bild-API (POST /v1/flows/image),
// med fotona i assets/foton/sammy som referens.
//
// Först skapas en huvudbild (pose "sit") från fotona. Övriga poser använder huvudbilden
// (och några foton) som referens, så att Sammy ser likadan ut i alla bilder.
//
//   npm run images -- --poses sit           bara huvudbilden (bra första test)
//   npm run images -- --poses happy,sleep   fler poser (kräver att huvudbilden finns)
//   npm run images                          alla poser som saknas
//   npm run images -- --force --poses sit   generera om
//
// Resultat: art/sammy/<pose>.png (kör sedan npm run art för WebP + julluva). Generation-id sparas lokalt i
// assets/genererat/sammy-bilder.json (utanför repot).

import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const APP = join(dirname(fileURLToPath(import.meta.url)), '..');
const ROOT = join(APP, '..');
const PHOTOS = join(ROOT, 'assets', 'foton', 'sammy');
const STATE_FILE = join(ROOT, 'assets', 'genererat', 'sammy-bilder.json');
const OUT = join(APP, 'art', 'sammy'); // sedan: npm run art
const API = 'https://api.elevenlabs.io/v1';
const MODEL = 'gpt-image-1.5';

const STYLE =
  'Cute 2D cartoon illustration for a Swedish children\'s app for ages 3–7, in the style of a modern picture book: ' +
  'clean rounded shapes, soft cel shading, gentle dark-brown outline, warm friendly colors, big expressive eyes. ' +
  'Full body, centered, the whole dog visible with a little margin, feet at the bottom. ' +
  'Transparent background, no ground, no shadow, no text, no frame.';

const DOG =
  'The character is Sammy, the young English cocker spaniel puppy in the reference photos: golden-red (apricot) coat, ' +
  'long wavy feathered ears that hang below the jaw, soft curly fur on the ears and chest, lighter cream fur on the chest and muzzle, ' +
  'dark brown kind eyes, black nose, feathered paws. Keep his look, proportions and colors exactly the same.';

const POSES = {
  sit: 'Sammy sits facing the viewer, head slightly tilted, a happy calm smile.',
  happy: 'Sammy jumps for joy: front paws in the air, ears flying outward, mouth open with tongue out, eyes squinting happily.',
  sniff: 'Sammy sniffs the ground: nose down close to the ground, tail up, curious, seen from the front-side.',
  scared: 'Sammy is scared: cowering low, ears pulled back, big worried eyes, tail tucked, trembling.',
  sleep: 'Sammy sleeps curled up lying down, eyes closed, peaceful, a small "z z" is NOT drawn.',
};
const HAT = ' He wears a red Santa hat with a white pom-pom, slightly tilted.';

const args = process.argv.slice(2);
const option = (name) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};
const force = args.includes('--force');
const withJul = args.includes('--jul');
const requested = (option('poses') ?? Object.keys(POSES).join(',')).split(',').map((p) => p.trim());

for (const envFile of [join(APP, '.env'), join(ROOT, '.env'), join(APP, '.env.local')]) {
  if (process.env.ELEVENLABS_API_KEY) break;
  if (existsSync(envFile)) process.loadEnvFile(envFile);
}
const apiKey = process.env.ELEVENLABS_API_KEY;
if (!apiKey) throw new Error('ELEVENLABS_API_KEY saknas.');

async function api(path, init = {}) {
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: { 'xi-api-key': apiKey, 'Content-Type': 'application/json', ...init.headers },
  });
  if (!res.ok) throw new Error(`ElevenLabs ${res.status}: ${await res.text()}`);
  return res.json();
}

const state = existsSync(STATE_FILE) ? JSON.parse(readFileSync(STATE_FILE, 'utf8')) : {};
const saveState = () => {
  mkdirSync(dirname(STATE_FILE), { recursive: true });
  writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));
};

const photos = readdirSync(PHOTOS)
  .filter((f) => /\.jpe?g$/i.test(f))
  .sort()
  .map((f) => ({ type: 'inline_base64', content_base64: readFileSync(join(PHOTOS, f)).toString('base64'), mime_type: 'image/jpeg' }));
if (!photos.length) throw new Error(`Inga foton i ${PHOTOS}`);

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function generate(name, prompt, images) {
  const { id } = await api('/flows/image', {
    method: 'POST',
    body: JSON.stringify({ model_id: MODEL, prompt, images, aspect_ratio: '2:3', quality: 'high', background: 'transparent' }),
  });
  console.log(`${name}: skapad ${id}, väntar …`);
  let delay = 2000;
  for (let waited = 0; waited < 10 * 60_000; waited += delay) {
    await sleep(delay);
    const g = await api(`/flows/image/${id}`);
    if (g.status === 'completed') {
      const res = await fetch(g.content_url);
      if (!res.ok) throw new Error(`Kunde inte hämta bilden: ${res.status}`);
      const file = join(OUT, `${name}.png`);
      writeFileSync(file, Buffer.from(await res.arrayBuffer()));
      console.log(`${name}: klar → ${file}`);
      return id;
    }
    if (g.status === 'failed') throw new Error(`${name} misslyckades: ${g.failure_reason} ${g.error_message ?? ''}`);
    delay = Math.min(delay * 1.5, 15_000);
  }
  throw new Error(`${name}: tog för lång tid`);
}

mkdirSync(OUT, { recursive: true });
const variants = withJul ? ['', '-jul'] : [''];

for (const pose of requested) {
  if (!POSES[pose]) throw new Error(`Okänd pose: ${pose}`);
  for (const suffix of variants) {
    const name = `${pose}${suffix}`;
    if (!force && existsSync(join(OUT, `${name}.png`))) {
      console.log(`${name}: finns redan (använd --force för att göra om)`);
      continue;
    }
    const prompt = `${STYLE}\n${DOG}\n${POSES[pose]}${suffix ? HAT : ''}`;
    let images;
    if (name === 'sit') {
      images = photos.slice(0, 5);
    } else {
      if (!state.sit) throw new Error('Huvudbilden saknas: kör först --poses sit.');
      images = [{ type: 'generation', generation_id: state.sit }, ...photos.slice(0, 3)];
    }
    state[name] = await generate(name, prompt, images);
    saveState();
  }
}
