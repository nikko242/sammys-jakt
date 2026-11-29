import { challengesFor, getChallenge } from '../content/challenges';
import { TREASURES } from '../content/themes';
import { distanceM, subscribeGps, type Fix } from '../geo';
import {
  DEFAULT_RADIUS_M,
  MIN_STATION_SPACING_M,
  newId,
  type Hunt,
  type LatLon,
  type Station,
  type Treasure,
  type TreasureKind,
} from '../model';
import { putPhoto, saveHunt, shrinkImage } from '../storage';
import { actionOf, cap, esc, pick, vibrate } from '../util';
import type { Cleanup, Nav } from './nav';

const THEME_ID = 'jul';
const POOR_ACCURACY_M = 30;

/** Vuxenläget: gå rutten och lägg ut stationer och skatten där du står. */
export function createScreen(root: HTMLElement, nav: Nav): Cleanup {
  const stations: Station[] = [];
  const library = challengesFor(THEME_ID);
  let treasure: Treasure | null = null;
  let kind: TreasureKind = 'present';
  let hintPhoto: Blob | null = null;
  let fix: Fix | null = null;
  let pendingPos: LatLon | null = null;
  let startPos: LatLon | null = null;
  let forceAction: string | null = null;
  let forceUntil = 0;

  root.innerHTML = `
    <section class="screen create">
      <header class="bar">
        <button class="pill" data-act="back">← Avbryt</button>
        <span class="pill" id="gps">GPS: väntar …</span>
      </header>
      <h1>Ny jakt</h1>
      <label class="field">Namn
        <input id="title" value="Sammys julklappsjakt" maxlength="60" />
      </label>
      <label class="field">Skatt
        <select id="kind">
          ${Object.entries(TREASURES)
            .map(([k, t]) => `<option value="${k}">${t.icon} ${cap(t.indefinite)}</option>`)
            .join('')}
        </select>
      </label>
      <p class="help">Gå rutten. Tryck <b>+ Station här</b> på varje ställe där Sammy ska dyka upp. Göm skatten sist och tryck <b>Skatten är här</b>.</p>
      <ol class="stations" id="stations"></ol>
      <p class="status" id="status"></p>
      <button class="big" data-act="add">+ Station här</button>
      <button class="big alt" data-act="treasure" id="treasure-btn"></button>
      <div class="treasure-box" id="treasure-box" hidden>
        <p id="treasure-text"></p>
        <label class="pill photo-btn">📷 Ledtrådsfoto på gömstället
          <input type="file" accept="image/*" capture="environment" id="photo" hidden />
        </label>
        <img id="photo-preview" class="photo-preview" alt="" hidden />
      </div>
      <button class="big ok" data-act="save" id="save" disabled>Spara jakten</button>

      <div class="sheet" id="sheet" hidden>
        <div class="sheet-inner">
          <h2>Välj utmaning</h2>
          <button class="choice" data-pick="random"><span>🎲</span>Slumpa</button>
          ${library.map((c) => `<button class="choice" data-pick="${c.id}"><span>${c.icon}</span>${esc(c.title)}</button>`).join('')}
          <button class="pill" data-act="cancel-pick">Avbryt</button>
        </div>
      </div>
    </section>`;

  const $ = <T extends HTMLElement>(id: string) => root.querySelector<T>(`#${id}`)!;
  const gpsEl = $('gps');
  const statusEl = $('status');
  const listEl = $('stations');
  const sheet = $('sheet');
  const treasureBtn = $<HTMLButtonElement>('treasure-btn');
  const saveBtn = $<HTMLButtonElement>('save');
  const kindSelect = $<HTMLSelectElement>('kind');
  const photoInput = $<HTMLInputElement>('photo');
  const preview = $<HTMLImageElement>('photo-preview');

  const unsubscribe = subscribeGps(
    (f) => {
      fix = f;
      if (!startPos && f.accuracyM <= 25) startPos = { ...f.pos };
      gpsEl.textContent = `GPS ±${Math.round(f.accuracyM)} m`;
      gpsEl.classList.toggle('warn', f.accuracyM > POOR_ACCURACY_M);
    },
    (msg) => {
      gpsEl.textContent = `GPS: ${msg}`;
      gpsEl.classList.add('warn');
    },
  );

  function currentPos(): LatLon | null {
    if (!fix) {
      statusEl.textContent = 'Väntar på GPS … Gå gärna ut under bar himmel.';
      return null;
    }
    statusEl.textContent =
      fix.accuracyM > POOR_ACCURACY_M ? `Obs: GPS:en är osäker just nu (±${Math.round(fix.accuracyM)} m).` : '';
    return { ...fix.pos };
  }

  /** Säger ifrån om punkten ligger för nära förra stationen (eller starten). Ett andra tryck lägger ändå. */
  function spacingOk(pos: LatLon, action: string): boolean {
    const ref = stations.at(-1)?.pos ?? startPos;
    if (!ref) return true;
    const d = distanceM(ref, pos);
    if (d >= MIN_STATION_SPACING_M) return true;
    if (forceAction === action && performance.now() < forceUntil) {
      forceAction = null;
      return true;
    }
    forceAction = action;
    forceUntil = performance.now() + 8000;
    const refName = stations.length ? 'förra stationen' : 'starten';
    statusEl.textContent = `För nära ${refName} (${Math.round(d)} m). Gå minst ${MIN_STATION_SPACING_M} m, annars säger Sammy "framme" direkt. Tryck igen för att lägga ändå.`;
    vibrate(250);
    return false;
  }

  function render(): void {
    listEl.innerHTML = stations
      .map((s, i) => {
        const c = getChallenge(s.challengeId);
        const ref = i > 0 ? stations[i - 1].pos : startPos;
        const near = ref ? distanceM(ref, s.pos) : Infinity;
        const refName = i > 0 ? 'förra' : 'starten';
        const warn = near < MIN_STATION_SPACING_M ? `<span class="warn-text">⚠ bara ${Math.round(near)} m från ${refName}</span>` : '';
        return `<li><span class="list-icon">${c.icon}</span><div class="list-text"><strong>${esc(c.title)}</strong>${warn}</div><button class="icon-btn" data-act="remove" data-index="${i}" aria-label="Ta bort">✕</button></li>`;
      })
      .join('');
    const info = TREASURES[kind];
    treasureBtn.textContent = treasure ? `${info.icon} Flytta ${info.name} hit` : `${info.icon} ${cap(info.name)} är här`;
    $('treasure-box').hidden = !treasure;
    $('treasure-text').textContent = treasure ? `${cap(info.name)} är sparad ✔` : '';
    saveBtn.disabled = !treasure;
  }

  function addStation(challengeId: string): void {
    if (!pendingPos) return;
    stations.push({ id: newId(), pos: pendingPos, radiusM: DEFAULT_RADIUS_M, challengeId });
    pendingPos = null;
    sheet.hidden = true;
    vibrate(60);
    render();
  }

  kindSelect.onchange = () => {
    kind = kindSelect.value as TreasureKind;
    if (treasure) treasure.kind = kind;
    render();
  };

  photoInput.onchange = async () => {
    const file = photoInput.files?.[0];
    if (!file) return;
    hintPhoto = await shrinkImage(file);
    preview.src = URL.createObjectURL(hintPhoto);
    preview.hidden = false;
  };

  root.onclick = async (e) => {
    const target = e.target as Element;
    const pickBtn = target.closest<HTMLElement>('[data-pick]');
    if (pickBtn) {
      const used = new Set(stations.map((s) => s.challengeId));
      const id = pickBtn.dataset.pick === 'random'
        ? pick(library.filter((c) => !used.has(c.id)).length ? library.filter((c) => !used.has(c.id)) : library).id
        : pickBtn.dataset.pick!;
      addStation(id);
      return;
    }

    switch (actionOf(e)) {
      case 'back':
        if ((stations.length === 0 && !treasure) || confirm('Avbryta utan att spara?')) nav.home();
        break;
      case 'add':
        pendingPos = currentPos();
        if (pendingPos && spacingOk(pendingPos, 'add')) sheet.hidden = false;
        break;
      case 'cancel-pick':
        pendingPos = null;
        sheet.hidden = true;
        break;
      case 'remove': {
        const index = Number(target.closest<HTMLElement>('[data-index]')?.dataset.index);
        stations.splice(index, 1);
        render();
        break;
      }
      case 'treasure': {
        const pos = currentPos();
        if (!pos || !spacingOk(pos, 'treasure')) break;
        treasure = { kind, pos, radiusM: DEFAULT_RADIUS_M };
        vibrate([60, 60, 60]);
        render();
        break;
      }
      case 'save': {
        if (!treasure) break;
        saveBtn.disabled = true;
        const title = $<HTMLInputElement>('title').value.trim() || 'Sammys jakt';
        if (hintPhoto) treasure.hintPhotoId = await putPhoto(hintPhoto);
        const hunt: Hunt = {
          id: newId(),
          title,
          themeId: THEME_ID,
          startPos: startPos ?? undefined,
          stations,
          treasure,
          createdAt: new Date().toISOString(),
        };
        saveHunt(hunt);
        nav.home();
        break;
      }
    }
  };

  render();

  return () => {
    unsubscribe();
    if (preview.src) URL.revokeObjectURL(preview.src);
  };
}
