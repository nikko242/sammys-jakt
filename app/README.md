# Sammys jakt – webbapp (WebXR-prototyp)

Vite, TypeScript och three.js. AR via WebXR (`immersive-ar` och `hit-test`) i Chrome på Android.

## Köra lokalt

```sh
npm install
npm run dev
```

## Testa på telefonen (USB)

WebXR, kameran och GPS:en kräver en säker kontext (https eller `localhost`). Det enklaste är att låta telefonens `localhost` peka på datorn:

1. Slå på **USB-felsökning** på telefonen och anslut den med kabel.
2. Öppna `chrome://inspect/#devices` i Chrome på datorn.
3. Klicka på **Port forwarding…** och lägg till `5173` → `localhost:5173`. Bocka i *Enable port forwarding*.
4. Öppna `http://localhost:5173` i Chrome på telefonen.
5. Tryck på **Starta AR** och godkänn kamera och plats.

Konsolen från telefonen syns under *inspect* på samma sida.

Kräver *Google Play Services for AR* på telefonen. Den installeras automatiskt första gången appen behöver den.

## Struktur

- `src/main.ts`: enkel router mellan skärmarna
- `src/screens/home.ts`: startsidan med sparade jakter
- `src/screens/create.ts`: vuxenläget, där man går rutten och lägger ut stationer och skatten med GPS
- `src/screens/play.ts`: jakten, med nosmätare, Sammy i AR vid varje station, utmaningskort, skatten och diplom
- `src/ar/arSession.ts`: WebXR-session, hit-test och automatisk placering av Sammy
- `src/ar/sammy.ts`: Sammy som billboard (pappfigur) med pop, andning och hopp
- `src/content/`: teman, skattyper, figurer (Sammy och Ville), utmaningsbiblioteket och mellanspelen
- `src/interludes/`: motorn för mellanspel. `scheduler.ts` bestämmer när ett mellanspel kommer (gången sträcka och tid), `runner.ts` spelar upp stegen och `sensors.ts` känner av klapp, skak och blås eller rop i mikrofonen

### Grafik

Sammys poser (sitter, glad, nosar, rädd och sover, med och utan tomteluva) genereras som SVG av gemensamma delar i `scripts/build-sammy.mjs` → `public/characters/sammy/`. Kör `npm run sammy` efter ändringar. Figurernas bilder per pose väljs i `src/content/characters.ts`. Animationerna i mellanspelen byter pose automatiskt (`ANIM_POSE`).

### Röster (ElevenLabs)

Replikerna genereras i förväg som MP3 i `public/voice/`, och appen spelar dem när de finns, annars talsyntes.

1. Lägg API-nyckeln i `app/.env.local`: `ELEVENLABS_API_KEY=...` (filen ignoreras av git).
2. `npm run voices -- --list` visar rösterna i kontot. Skriv in valda `voiceId` för Sammy och Ville i `voices.json`.
3. `npm run voices -- --dry-run` visar vad som genereras och hur många tecken det blir.
4. `npm run voices` genererar det som saknas och skriver `public/voice/manifest.json`.

Nyckeln per replik är en hash av figur och text (`src/voice/key.ts`). En ändrad text blir alltså en ny fil, och `--prune` tar bort gamla.

### Mellanspel

Mellanspelen är ren data (`Interlude` i `src/model.ts`, innehållet i `src/content/interludes.ts`): en lista med steg som `say`, `sound`, `anim`, `enter`/`exit`, `wait`, `interact` (tap/shake/blow/shout) och `reward`. Nya mellanspel läggs till utan ny kod och kan på sikt laddas som JSON eller genereras.

Lägg till `?debug` i adressen för att få en knapp som startar ett mellanspel direkt på nosmätaren: https://nikko242.github.io/sammys-jakt/?debug
- `src/geo.ts`, `src/audio.ts`, `src/speech.ts`, `src/storage.ts`: GPS och kompass, syntetiska skall, talsyntes, samt localStorage och IndexedDB
- `public/characters/`: figurernas bilder (Sammy som AI-bild och SVG-poser, Ville som platshållare)

## Publicering

GitHub Actions (`.github/workflows/ci.yml`) bygger appen vid varje push. Från `main` publiceras `app/dist` på GitHub Pages: https://nikko242.github.io/sammys-jakt/

Repot ligger under det privata kontot `nikko242`. gh:s aktiva konto är jobbkontot, så gh-kommandon körs med `GH_TOKEN=$(gh auth token --user nikko242) gh …`.

### AI-bilder

Källbilder med transparent bakgrund läggs i `art/<figur>/<pose>.png`, t.ex. från ChatGPT eller `npm run images` (ElevenLabs, kräver Pro). `npm run art` gör om dem till WebP i `public/characters/` och lägger på tomteluvan (luvans läge per bild står i `HAT` i `scripts/prepare-art.mjs`). Vilka poser som finns som AI-bild anges i `SAMMY_ART` i `src/content/characters.ts`. Saknade poser visas med AI-bilden för `sit` och en animation.
