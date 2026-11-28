import './style.css';
import { isArSupported, startAr, type ArHandle, type ArPhase } from './ar/arSession';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

const startScreen = $<HTMLElement>('start-screen');
const startBtn = $<HTMLButtonElement>('start');
const status = $<HTMLParagraphElement>('status');
const overlay = $<HTMLDivElement>('overlay');
const gps = $<HTMLSpanElement>('gps');
const hint = $<HTMLParagraphElement>('hint');
const exitBtn = $<HTMLButtonElement>('exit');
const moveBtn = $<HTMLButtonElement>('move');

const HINTS: Record<ArPhase, string> = {
  searching: 'Rör telefonen långsamt över marken …',
  ready: 'Tryck för att ställa Sammy här!',
  placed: 'Tryck på Sammy!',
};

// Tryck på knappar i overlayn ska inte också bli "select" i AR-scenen.
for (const btn of [exitBtn, moveBtn]) {
  btn.addEventListener('beforexrselect', (e) => e.preventDefault());
}

let ar: ArHandle | null = null;
let gpsWatch: number | null = null;

void (async () => {
  if (!(await isArSupported())) {
    startBtn.disabled = true;
    status.textContent = 'AR stöds inte här. Öppna sidan i Chrome på en Android-telefon med ARCore.';
  }
})();

startBtn.addEventListener('click', async () => {
  status.textContent = '';
  startGps();
  overlay.hidden = false;
  try {
    ar = await startAr({
      overlay,
      sammyUrl: `${import.meta.env.BASE_URL}sammy-placeholder.svg`,
      onPhase: (phase) => {
        hint.textContent = HINTS[phase];
        moveBtn.hidden = phase !== 'placed';
      },
      onEnd: () => {
        ar = null;
        overlay.hidden = true;
        startScreen.hidden = false;
        stopGps();
      },
    });
    startScreen.hidden = true;
  } catch (err) {
    overlay.hidden = true;
    stopGps();
    status.textContent = `Kunde inte starta AR: ${err instanceof Error ? err.message : String(err)}`;
  }
});

exitBtn.addEventListener('click', () => ar?.end());
moveBtn.addEventListener('click', () => ar?.moveSammy());

function startGps(): void {
  if (!('geolocation' in navigator) || gpsWatch !== null) return;
  gpsWatch = navigator.geolocation.watchPosition(
    (pos) => {
      gps.textContent = `GPS ±${Math.round(pos.coords.accuracy)} m`;
    },
    (err) => {
      gps.textContent = `GPS: ${err.message}`;
    },
    { enableHighAccuracy: true, maximumAge: 2000 },
  );
}

function stopGps(): void {
  if (gpsWatch !== null) navigator.geolocation.clearWatch(gpsWatch);
  gpsWatch = null;
  gps.textContent = 'GPS: –';
}
