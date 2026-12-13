import { isArSupported, startAr, type ArHandle } from '../ar/arSession';
import { bark, sniff, unlockAudio } from '../audio';
import { getChallenge, WRONG_ANSWER } from '../content/challenges';
import { interludesFor } from '../content/interludes';
import { characterImage, characterRig, type Pose } from '../content/characters';
import { fillText, getTheme, HINT_PHOTO_LINE, TREASURES } from '../content/themes';
import { bearingDeg, distanceM, subscribeGps, subscribeHeading } from '../geo';
import { runInterlude } from '../interludes/runner';
import { InterludeScheduler } from '../interludes/scheduler';
import { MIN_RADIUS_M, type Challenge, type Hunt, type Interlude, type LatLon, type Station } from '../model';
import { speak, stopSpeaking } from '../speech';
import { getPhoto } from '../storage';
import { actionOf, cap, esc, keepAwake, pick, vibrate } from '../util';
import type { Cleanup, Nav } from './nav';

interface Target {
  pos: LatLon;
  radiusM: number;
  station?: Station;
}

/** Nosmätarens nivå 0–5 utifrån avstånd. 5 = framme. */
function meterLevel(d: number, radiusM: number): number {
  if (d <= radiusM) return 5;
  if (d < Math.max(25, radiusM * 2)) return 4;
  if (d < 40) return 3;
  if (d < 80) return 2;
  if (d < 150) return 1;
  return 0;
}

const KID_HINTS = [
  'Sniff sniff … vart ska vi gå?',
  'Sammy känner en liten doft!',
  'Det luktar lite mer nu!',
  'Varmare! Sammy viftar på svansen!',
  'Jättevarmt! Nu är vi nära!',
  'Här är det!',
];
/** Hur ofta Sammy låter per nivå (ms). Låg nivå = nosar, hög = skäller. */
const SOUND_INTERVAL_MS = [8000, 6000, 4500, 3000, 1800, 1000];

const AR_HINT = 'Titta! Där kommer Sammy …';

/** Så många positioner i rad inom radien krävs för "framme". */
const ARRIVE_FIXES = 2;

/** ?debug i adressen visar en knapp som startar ett mellanspel direkt. */
const DEBUG = new URLSearchParams(location.search).has('debug');

const arSupported = isArSupported();

export function playScreen(root: HTMLElement, overlay: HTMLElement, nav: Nav, hunt: Hunt): Cleanup {
  const theme = getTheme(hunt.themeId);
  const treasure = TREASURES[hunt.treasure.kind];
  const say = (text: string) => speak(fillText(text, treasure));
  const sammy = (pose: Pose) => characterImage('sammy', pose, theme.skin);
  const targets: Target[] = [
    ...hunt.stations.map((s) => ({ pos: s.pos, radiusM: s.radiusM, station: s })),
    { pos: hunt.treasure.pos, radiusM: hunt.treasure.radiusM },
  ];

  const scheduler = new InterludeScheduler(interludesFor(hunt.themeId));
  let index = 0;
  let arrivedIndex = -1;
  let rewards = 0;
  let disposed = false;
  let stopSeek: (() => void) | null = null;
  let ar: ArHandle | null = null;
  /** Vad som händer när AR-sessionen tar slut. Inget satt = användaren avbröt. */
  let afterAr: (() => void) | null = null;
  let hintUrl: string | null = null;

  if (hunt.treasure.hintPhotoId) {
    void getPhoto(hunt.treasure.hintPhotoId).then((blob) => {
      if (blob && !disposed) hintUrl = URL.createObjectURL(blob);
    });
  }

  const target = () => targets[index];
  const label = () =>
    target().station ? `Station ${index + 1} av ${hunt.stations.length}` : `${treasure.icon} ${cap(treasure.name)}`;
  const basket = () => `${theme.rewardIcon} × ${rewards}`;
  const addRewards = (delta: number) => {
    rewards = Math.max(0, rewards + delta);
    document.querySelectorAll('.basket').forEach((b) => (b.textContent = basket()));
  };
  const bar = () => `
    <header class="bar">
      <button class="pill" data-act="quit" aria-label="Avsluta">✕</button>
      <span class="pill">${label()}</span>
      <span class="pill basket">${basket()}</span>
    </header>`;

  function quit(): void {
    if (confirm('Avsluta jakten?')) nav.home();
  }

  // 1. Start

  function showIntro(): void {
    root.innerHTML = `
      <section class="screen center">
        <img class="sammy-big bob" src="${sammy('sit')}" alt="Sammy" />
        <h1>${esc(hunt.title)}</h1>
        <p>${hunt.stations.length} stationer och ${treasure.indefinite} att hitta.</p>
        <button class="big" data-act="start">Starta jakten</button>
        <button class="pill" data-act="home">Tillbaka</button>
      </section>`;
    root.onclick = (e) => {
      const act = actionOf(e);
      if (act === 'home') nav.home();
      if (act === 'start') {
        unlockAudio();
        void keepAwake(true);
        showSeek();
        void say(theme.intro);
      }
    };
  }

  // 2. Nosmätaren: gå mot nästa mål

  function showSeek(): void {
    const t = target();
    root.innerHTML = `
      <section class="screen center seek">
        ${bar()}
        <img class="sammy-big sniff" src="${sammy('sniff')}" alt="Sammy nosar" />
        <div class="paws" aria-label="Nosmätare">${'<span>🐾</span>'.repeat(5)}</div>
        <p class="kid-hint" id="kid-hint">${KID_HINTS[0]}</p>
        <div class="adult">
          <span class="arrow" id="arrow" hidden>⬆</span>
          <span id="dist">Väntar på GPS …</span>
        </div>
        <button class="pill" data-act="arrive">Vi är framme</button>
        ${DEBUG ? '<button class="pill" data-act="interlude">Händelse (debug)</button>' : ''}
        <div class="stage" id="stage" hidden></div>
      </section>`;

    const stage = root.querySelector<HTMLElement>('#stage')!;
    let interlude: AbortController | null = null;
    let insideCount = 0;

    const playInterlude = (it: Interlude) => {
      if (interlude) return;
      interlude = new AbortController();
      runInterlude(it, { stage, addRewards, skin: theme.skin, signal: interlude.signal })
        .catch((err) => {
          if (!interlude?.signal.aborted) console.error(err);
        })
        .finally(() => (interlude = null));
    };

    const paws = [...root.querySelectorAll<HTMLElement>('.paws span')];
    const kidHint = root.querySelector<HTMLElement>('#kid-hint')!;
    const distEl = root.querySelector<HTMLElement>('#dist')!;
    const arrow = root.querySelector<HTMLElement>('#arrow')!;

    let level = -1;
    let lastSound = 0;
    let bearing: number | null = null;
    let heading: number | null = null;

    const updateArrow = () => {
      if (bearing === null || heading === null) return;
      arrow.hidden = false;
      arrow.style.transform = `rotate(${bearing - heading}deg)`;
    };

    const unsubGps = subscribeGps(
      (fix) => {
        const d = distanceM(fix.pos, t.pos);
        bearing = bearingDeg(fix.pos, t.pos);
        distEl.textContent = `≈ ${Math.round(d)} m  (GPS ±${Math.round(fix.accuracyM)} m)`;
        if (interlude) return; // nosmätaren pausar under mellanspel

        const it = scheduler.onFix(fix, d, rewards);
        if (it) {
          playInterlude(it);
          return;
        }

        // Radien följer GPS-noggrannheten, mellan MIN_RADIUS_M och stationens radie.
        const radius = Math.min(t.radiusM, Math.max(MIN_RADIUS_M, fix.accuracyM));
        insideCount = d <= radius ? insideCount + 1 : 0;
        const next = insideCount >= ARRIVE_FIXES ? 5 : Math.min(4, meterLevel(d, radius));
        if (level >= 0 && next > level) {
          bark(0.6);
          vibrate(80);
        }
        level = next;
        paws.forEach((p, i) => p.classList.toggle('on', i < level));
        kidHint.textContent = KID_HINTS[level];
        updateArrow();
        // Efter "inte framme än" krävs att man lämnar radien innan Sammy säger "framme" igen.
        if (level < 5) arrivedIndex = -1;
        else if (arrivedIndex !== index) arrive();
      },
      (msg) => (distEl.textContent = `GPS: ${msg}`),
    );
    const unsubHeading = subscribeHeading((h) => {
      heading = h;
      updateArrow();
    });
    const soundTimer = setInterval(() => {
      if (level < 0 || interlude) return;
      const now = performance.now();
      if (now - lastSound < SOUND_INTERVAL_MS[level]) return;
      lastSound = now;
      if (level >= 2) bark(0.3 + level * 0.12);
      else sniff();
    }, 250);

    scheduler.startLeg();
    stopSeek = () => {
      unsubGps();
      unsubHeading();
      clearInterval(soundTimer);
      interlude?.abort();
      stopSeek = null;
    };

    root.onclick = (e) => {
      if (interlude) return;
      const act = actionOf(e);
      if (act === 'arrive') arrive();
      if (act === 'quit') quit();
      if (act === 'interlude') {
        const it = scheduler.next(rewards);
        if (it) playInterlude(it);
      }
    };
  }

  // 3. Framme: be den vuxna lyfta telefonen

  function arrive(): void {
    arrivedIndex = index;
    stopSeek?.();
    vibrate([200, 100, 200]);
    bark();
    showArrived();
    void say(pick(theme.arrive));
  }

  function showArrived(): void {
    root.innerHTML = `
      <section class="screen center">
        ${bar()}
        <img class="sammy-big hop-loop" src="${sammy('happy')}" alt="Sammy" />
        <h2>Voff! Sammy har hittat något!</h2>
        <p>Lyft telefonen och titta efter Sammy.</p>
        <button class="big" data-act="show">Visa Sammy</button>
        <button class="pill" data-act="back">Vi är inte framme än</button>
      </section>`;
    root.onclick = (e) => {
      const act = actionOf(e);
      if (act === 'show') void showScene();
      if (act === 'back') showSeek();
      if (act === 'quit') quit();
    };
  }

  // 4. Scenen: Sammy i AR (eller på skärmen om AR saknas) med utmaningen eller skatten

  async function showScene(): Promise<void> {
    stopSpeaking();
    const challenge = target().station ? getChallenge(target().station!.challengeId) : null;

    if (await arSupported) {
      overlay.innerHTML = `
        <div class="bar">
          <button class="pill" data-act="exit" aria-label="Stäng">✕</button>
          <span class="pill">${label()}</span>
          <span class="pill basket">${basket()}</span>
        </div>
        <div class="ar-bottom">
          <p class="hint" id="ar-hint">${AR_HINT}</p>
          <div id="ar-card"></div>
        </div>`;
      overlay.hidden = false;
      const hintEl = overlay.querySelector<HTMLElement>('#ar-hint')!;
      const cardEl = overlay.querySelector<HTMLElement>('#ar-card')!;
      overlay.onclick = (e) => {
        if (actionOf(e) === 'exit') ar?.end();
      };
      afterAr = null;
      try {
        ar = await startAr({
          overlay,
          sammyUrl: sammy('sit'),
          sammyRig: characterRig('sammy', 'sit'),
          onPhase: (phase) => {
            hintEl.textContent = phase === 'placed' ? '' : AR_HINT;
            if (phase === 'placed' && !cardEl.hasChildNodes()) mountCard(cardEl, challenge, () => ar?.hop());
          },
          onSammyTap: () => {
            ar?.hop();
            void say(challenge ? challenge.line : theme.treasureNear);
          },
          onEnd: () => {
            ar = null;
            overlay.hidden = true;
            overlay.innerHTML = '';
            overlay.onclick = null;
            if (disposed) return;
            const next = afterAr;
            afterAr = null;
            (next ?? showArrived)();
          },
        });
      } catch (err) {
        overlay.hidden = true;
        overlay.innerHTML = '';
        console.error(err);
        showFlatScene(challenge);
      }
    } else {
      showFlatScene(challenge);
    }
  }

  /** Reserv utan AR: Sammy på skärmen. */
  function showFlatScene(challenge: Challenge | null): void {
    root.innerHTML = `
      <section class="screen center">
        ${bar()}
        <img class="sammy-big" id="flat-sammy" src="${sammy('sit')}" alt="Sammy" />
        <div id="flat-card"></div>
      </section>`;
    const img = root.querySelector<HTMLElement>('#flat-sammy')!;
    root.onclick = (e) => {
      if (actionOf(e) === 'quit') quit();
    };
    mountCard(root.querySelector<HTMLElement>('#flat-card')!, challenge, () => {
      img.classList.remove('jump');
      void img.offsetWidth;
      img.classList.add('jump');
    });
  }

  /** Kortet med utmaningen eller skatten. Samma i AR-overlayn och utan AR. */
  function mountCard(el: HTMLElement, challenge: Challenge | null, hop: () => void): void {
    if (challenge) {
      el.innerHTML = `
        <div class="card">
          <div class="card-icon">${challenge.icon}</div>
          <p class="card-title">${esc(challenge.title)}</p>
          ${challenge.answers
            ? `<div class="answers">${challenge.answers.map((a, i) => `<button data-answer="${i}">${a.icon}</button>`).join('')}</div>`
            : ''}
          <div class="actions">
            <button class="pill" data-act="repeat">🔁 Igen</button>
            ${challenge.answers ? '' : '<button class="ok" data-act="done">✔ Klarat!</button>'}
          </div>
        </div>`;
      void say(challenge.line);
    } else {
      el.innerHTML = `
        <div class="card">
          <div class="card-icon">${treasure.icon}</div>
          <p class="card-title">Leta efter ${esc(treasure.name)}!</p>
          <img class="hint-photo" id="hint-photo" alt="Ledtråd" hidden />
          <div class="actions">
            ${hunt.treasure.hintPhotoId ? '<button class="pill" data-act="hint">💡 Ledtråd</button>' : ''}
            <button class="ok" data-act="found">${treasure.icon} Hittad!</button>
          </div>
        </div>`;
      void say(theme.treasureNear);
    }

    let busy = false;
    el.onclick = async (e) => {
      if (busy) return;
      const act = actionOf(e);
      const answerBtn = (e.target as Element).closest<HTMLElement>('[data-answer]');
      const answer = answerBtn ? challenge?.answers?.[Number(answerBtn.dataset.answer)] : undefined;

      if (act === 'repeat' && challenge) {
        hop();
        void say(challenge.line);
      } else if (act === 'hint' && hintUrl) {
        const img = el.querySelector<HTMLImageElement>('#hint-photo')!;
        img.src = hintUrl;
        img.hidden = false;
        void say(HINT_PHOTO_LINE);
      } else if (act === 'found') {
        busy = true;
        hop();
        leaveScene(showFound);
      } else if (act === 'done' || answer?.correct) {
        busy = true;
        addRewards(1);
        answerBtn?.classList.add('right');
        hop();
        bark();
        vibrate(120);
        await say(pick(theme.praise));
        leaveScene(nextTarget);
      } else if (answerBtn) {
        answerBtn.classList.add('wrong');
        void say(pick(WRONG_ANSWER));
      }
    };
  }

  function leaveScene(next: () => void): void {
    if (ar) {
      afterAr = next;
      ar.end();
    } else {
      next();
    }
  }

  function nextTarget(): void {
    index++;
    showSeek();
    void say(theme.next);
  }

  // 5. Hittad!

  function showFound(): void {
    void keepAwake(false);
    const colors = ['#d62828', '#f2c14e', '#2a9d8f', '#f7f3ea', '#2a6fdb'];
    const confetti = Array.from({ length: 40 }, (_, i) => {
      const style = `left:${Math.random() * 100}%;background:${colors[i % colors.length]};animation-delay:${Math.random() * 1.5}s;animation-duration:${2.5 + Math.random() * 2}s`;
      return `<i style="${style}"></i>`;
    }).join('');

    root.innerHTML = `
      <section class="screen center found">
        <div class="confetti" aria-hidden="true">${confetti}</div>
        <img class="sammy-big hop-loop" src="${sammy('happy')}" alt="Sammy" />
        <h1>Hittad! ${treasure.icon}</h1>
        <p class="big-text">${basket()}</p>
        <label class="big">📷 Ta ett foto
          <input type="file" accept="image/*" capture="environment" id="found-photo" hidden />
        </label>
        <div id="diploma"></div>
        <button class="pill" data-act="home">Till start</button>
      </section>`;
    bark();
    vibrate([100, 50, 100, 50, 300]);
    void say(theme.treasureFound);

    const input = root.querySelector<HTMLInputElement>('#found-photo')!;
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) return;
      const url = URL.createObjectURL(file);
      const date = new Date().toLocaleDateString('sv-SE', { day: 'numeric', month: 'long', year: 'numeric' });
      root.querySelector('#diploma')!.innerHTML = `
        <figure class="diploma">
          <img src="${url}" alt="Hittad!" />
          <figcaption>
            <strong>Bra jobbat, spårhund!</strong><br />
            Du hjälpte Sammy att hitta ${esc(treasure.name)}.<br />
            ${date} · ${basket()}
          </figcaption>
        </figure>`;
    };
    root.onclick = (e) => {
      if (actionOf(e) === 'home') nav.home();
    };
  }

  showIntro();

  return () => {
    disposed = true;
    stopSeek?.();
    ar?.end();
    stopSpeaking();
    void keepAwake(false);
    if (hintUrl) URL.revokeObjectURL(hintUrl);
  };
}
