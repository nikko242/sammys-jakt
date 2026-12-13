// Genererar Sammys och Villes repliker som MP3 med ElevenLabs, så att appen kan spela
// riktiga röster offline. Redan genererade repliker hoppas över (cache per replik).
//
//   npm run voices -- --list       visa röster i ditt ElevenLabs-konto
//   npm run voices -- --dry-run    visa vad som skulle genereras och hur många tecken
//   npm run voices                 generera det som saknas
//   npm run voices -- --only sammy-1a2b3c4d   generera om en enskild replik
//   npm run voices -- --prune      ta bort filer för repliker som inte längre finns
//   npm run voices -- --redo sammy gör om alla repliker för en figur (t.ex. efter byte av röst)
//
// Med "tags": true i voices.json (modellen eleven_v3) får varje mening en känsloinstruktion,
// t.ex. [excited] eller [scared], efter animationen i mellanspelet och skiljetecknen.
// Instruktionerna hörs inte och syns inte i appen. "playbackRate" skrivs till manifestet:
// appen spelar då figurens repliker snabbare och ljusare (t.ex. 1.2 för en valp).
//
// API-nyckeln läses från ELEVENLABS_API_KEY eller från app/.env.local (ligger aldrig i git).
// Röster och inställningar per figur finns i app/voices.json.

import { existsSync, mkdirSync, readFileSync, readdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const APP = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(APP, 'public', 'voice');
const API = 'https://api.elevenlabs.io/v1';

const args = process.argv.slice(2);
const flag = (name) => args.includes(`--${name}`);
const option = (name) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};

// Nyckeln: från miljön, annars första env-fil som finns. ../.env skapas av `elevenlabs onboard`.
for (const envFile of [join(APP, '.env'), join(APP, '..', '.env'), join(APP, '.env.local')]) {
  if (process.env.ELEVENLABS_API_KEY) break;
  if (existsSync(envFile)) process.loadEnvFile(envFile);
}
const apiKey = process.env.ELEVENLABS_API_KEY;
const config = JSON.parse(readFileSync(join(APP, 'voices.json'), 'utf8'));

async function api(path, init = {}) {
  if (!apiKey) throw new Error('ELEVENLABS_API_KEY saknas (sätt den i miljön eller i app/.env.local).');
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: { 'xi-api-key': apiKey, 'Content-Type': 'application/json', ...init.headers },
  });
  if (res.status === 401) {
    const shape = apiKey.startsWith('sk_') ? '' : ' (ElevenLabs-nycklar börjar med "sk_")';
    fail(`ElevenLabs avvisade nyckeln${shape}. Kontrollera ELEVENLABS_API_KEY i app/.env.local.\n${await res.text()}`);
  }
  if (!res.ok) fail(`ElevenLabs ${res.status}: ${await res.text()}`);
  return res;
}

function fail(message) {
  console.error(message);
  process.exitCode = 1;
  throw new Error('avbrutet');
}

process.on('uncaughtException', (err) => {
  if (err.message !== 'avbrutet') console.error(err);
  process.exitCode = 1;
});

if (flag('list')) {
  const { voices } = await (await api('/voices')).json();
  for (const v of voices) {
    const labels = Object.values(v.labels ?? {}).join(', ');
    console.log(`${v.voice_id}  ${v.name.padEnd(28)} ${labels}`);
  }
  process.exit(0);
}

// Läs replikerna ur appens innehåll via Vite (TypeScript, import.meta.env osv.).
const vite = await createServer({ root: APP, logLevel: 'error', server: { middlewareMode: true }, appType: 'custom' });
let lines;
try {
  const { collectLines } = await vite.ssrLoadModule('/src/voice/lines.ts');
  lines = collectLines();
} finally {
  await vite.close();
}

mkdirSync(OUT, { recursive: true });
const only = option('only');
const redo = option('redo');
const missing = lines.filter((l) =>
  only ? l.key === only : redo ? l.who === redo : !existsSync(join(OUT, `${l.key}.mp3`)),
);
const spoken = (l) => (config.characters[l.who]?.tags ? withTags(l) : l.text);
const chars = missing.reduce((sum, l) => sum + spoken(l).length, 0);

console.log(`${lines.length} repliker, ${missing.length} att generera (${chars} tecken).`);

if (flag('prune')) {
  const keep = new Set(lines.map((l) => `${l.key}.mp3`));
  for (const file of readdirSync(OUT)) {
    if (file.endsWith('.mp3') && !keep.has(file)) {
      unlinkSync(join(OUT, file));
      console.log('tog bort', file);
    }
  }
}

if (flag('dry-run')) {
  for (const l of missing) console.log(`  ${l.key}  ${spoken(l)}`);
  process.exit(0);
}

for (const [i, line] of missing.entries()) {
  const voice = config.characters[line.who];
  if (!voice?.voiceId) throw new Error(`Ingen röst för "${line.who}" i voices.json.`);
  const body = {
    text: spoken(line),
    model_id: voice.model ?? config.model,
    voice_settings: voice.settings,
  };
  const languageCode = voice.languageCode ?? config.languageCode;
  if (languageCode) body.language_code = languageCode;

  const res = await api(`/text-to-speech/${voice.voiceId}?output_format=mp3_44100_128`, {
    method: 'POST',
    body: JSON.stringify(body),
    headers: { Accept: 'audio/mpeg' },
  });
  writeFileSync(join(OUT, `${line.key}.mp3`), Buffer.from(await res.arrayBuffer()));
  console.log(`[${i + 1}/${missing.length}] ${line.key}  ${body.text}`);
}

// Manifestet talar om för appen vilka repliker som finns som fil.
const available = lines.filter((l) => existsSync(join(OUT, `${l.key}.mp3`))).map((l) => l.key);
const rates = Object.fromEntries(
  Object.entries(config.characters)
    .filter(([, v]) => v.playbackRate && v.playbackRate !== 1)
    .map(([who, v]) => [who, v.playbackRate]),
);
writeFileSync(join(OUT, 'manifest.json'), JSON.stringify({ rates, keys: available }, null, 1) + '\n');
console.log(`manifest.json: ${available.length} av ${lines.length} repliker har ljudfil.`);

/** Känsla per animation i mellanspelen. */
function moodTag(mood) {
  switch (mood) {
    case 'jump':
    case 'run':
    case 'spin':
      return 'excited';
    case 'hide':
    case 'shake':
      return 'scared';
    case 'sniff':
      return 'curious';
    case 'sleep':
      return 'sleepy';
    default:
      return undefined;
  }
}

/** Lägger en känsloinstruktion (eleven_v3) före meningar, bara när känslan byts (sparar tecken). */
function withTags(line) {
  const sentences = line.text.split(/(?<=[!?.…])\s+/);
  const mood = moodTag(line.mood);
  let current;
  return sentences
    .map((s, i) => {
      let tag;
      if (/\b(hihi|haha|hoho)\b/i.test(s)) tag = 'giggles';
      else if (/gä+sp|trött|sömnig/i.test(s)) tag = 'sleepy';
      else if (/\baj aj\b|hjälp!/i.test(s)) tag = 'scared';
      else if (i === 0 && mood) tag = mood;
      else if (mood === 'scared' || mood === 'sleepy') tag = mood;
      else if (s.endsWith('?')) tag = 'curious';
      else if (s.endsWith('!')) tag = 'excited';
      if (!tag || tag === current) return s;
      current = tag;
      return `[${tag}] ${s}`;
    })
    .join(' ');
}
