import './style.css';
import { createScreen } from './screens/create';
import { homeScreen } from './screens/home';
import { labScreen } from './screens/lab';
import type { Cleanup, Nav } from './screens/nav';
import { playScreen } from './screens/play';

const root = document.getElementById('app')!;
const overlay = document.getElementById('ar-overlay')!;

// Tryck på knappar och kort i AR-overlayn ska inte också bli "select" i AR-scenen.
overlay.addEventListener('beforexrselect', (e) => {
  if ((e.target as Element).closest('button, label, input, .card')) e.preventDefault();
});

let cleanup: Cleanup | void;

function show(render: () => Cleanup | void): void {
  cleanup?.();
  cleanup = undefined;
  root.onclick = null;
  root.replaceChildren();
  window.scrollTo(0, 0);
  cleanup = render();
}

const nav: Nav = {
  home: () => show(() => homeScreen(root, nav)),
  create: () => show(() => createScreen(root, nav)),
  play: (hunt) => show(() => playScreen(root, overlay, nav, hunt)),
};

// ?lab visar en verkstad för Sammys animationer.
if (new URLSearchParams(location.search).has('lab')) show(() => labScreen(root));
else nav.home();
