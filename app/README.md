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

- `src/main.ts`: startskärm, overlay och GPS-visning
- `src/ar/arSession.ts`: WebXR-session, hit-test, ringen som visar var Sammy hamnar och tryck
- `src/ar/sammy.ts`: Sammy som billboard (pappfigur) med pop, andning och hopp
- `src/speech.ts`: platshållarröst (talsyntes, sv-SE)
- `public/sammy-placeholder.svg`: tillfällig Sammy-grafik

## Publicering

GitHub Actions (`.github/workflows/ci.yml`) bygger appen vid varje push. Från `main` publiceras `app/dist` på GitHub Pages: https://nikko242.github.io/sammys-jakt/

Repot ligger under det privata kontot `nikko242`. gh:s aktiva konto är jobbkontot, så gh-kommandon körs med `GH_TOKEN=$(gh auth token --user nikko242) gh …`.
