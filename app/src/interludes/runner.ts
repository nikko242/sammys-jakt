import { playSound, SOUND_MS } from '../audio';
import { RigView } from '../characters/rigView';
import { ANIM_POSE, CHARACTERS, characterImage, characterRig } from '../content/characters';
import type { ActorAnim, CharacterId, InteractAction, Interlude, InterludeStep } from '../model';
import { speak, stopSpeaking } from '../speech';
import { vibrate } from '../util';
import { sleep, waitForLoudness, waitForShakes, waitForTaps } from './sensors';

export interface InterludeContext {
  /** Tom container som scenen ritas i (helskärm). */
  stage: HTMLElement;
  addRewards(delta: number): void;
  /** Temats utstyrsel (t.ex. 'jul' = tomteluva). */
  skin?: string;
  signal: AbortSignal;
}

const PROMPT_ICON: Record<InteractAction, string> = { tap: '👆', shake: '📳', blow: '🌬️', shout: '📣' };
const ENTER_MS = 700;

/** Spelar upp ett mellanspel steg för steg. Avbryts via ctx.signal. */
export async function runInterlude(interlude: Interlude, ctx: InterludeContext): Promise<void> {
  const { stage, signal } = ctx;
  stage.innerHTML = `
    <div class="actors">
      ${interlude.characters
        .map((id) => `<img class="actor anim-idle" data-who="${id}" src="${characterImage(id, 'sit', ctx.skin)}" alt="${CHARACTERS[id].name}" ${id === 'sammy' ? '' : 'hidden'} />`)
        .join('')}
    </div>
    <p class="bubble"></p>
    <div class="prompt" hidden>
      <span class="prompt-icon"></span>
      <span class="prompt-text"></span>
      <div class="meter" hidden><i></i></div>
      <button class="pill" data-done>Klart ✔</button>
    </div>`;
  stage.hidden = false;

  const actor = (who: CharacterId) => stage.querySelector<HTMLElement>(`[data-who="${who}"]`)!;
  const bubble = stage.querySelector<HTMLElement>('.bubble')!;

  // Figurer med rigg ritas i en canvas och rör sig själva; övriga är bilder med CSS-animationer.
  const views = new Map<CharacterId, RigView>();
  for (const id of interlude.characters) {
    const rig = characterRig(id);
    if (!rig) continue;
    const img = actor(id);
    const view = new RigView(characterImage(id, 'sit', ctx.skin), rig, CHARACTERS[id].name);
    view.canvas.className = 'actor rigged';
    view.canvas.dataset.who = id;
    view.canvas.hidden = img.hidden;
    img.replaceWith(view.canvas);
    views.set(id, view);
  }
  // Förladda poserna så att bildbytena inte blinkar.
  for (const id of interlude.characters) {
    if (views.has(id)) continue;
    for (const pose of new Set(Object.values(ANIM_POSE))) new Image().src = characterImage(id, pose, ctx.skin);
  }
  /** Byt animation, och bild när animationen har en egen pose (enter/exit behåller bilden). */
  const setAnim = (who: CharacterId, anim: ActorAnim | string) => {
    const el = actor(who);
    const view = views.get(who);
    if (view) {
      // In och ut sköts av CSS, resten av riggen.
      const move = anim.startsWith('enter-') || anim.startsWith('exit-');
      el.className = move ? `actor rigged anim-${anim}` : 'actor rigged';
      if (!move) view.play(anim as ActorAnim);
      return;
    }
    if (!(el instanceof HTMLImageElement)) return;
    el.className = `actor anim-${anim}`;
    const pose = ANIM_POSE[anim as ActorAnim];
    if (pose) {
      el.src = characterImage(who, pose, ctx.skin);
      // Saknas bild för posen får CSS visa den (t.ex. lägga figuren ner när den sover).
      el.classList.toggle('fallback-pose', !CHARACTERS[who].hasPose(pose));
    }
  };
  // Web Animations, så att figurens CSS-animation (t.ex. "hide") fortsätter efteråt.
  const kick = (el: HTMLElement) =>
    el.animate(
      [{ transform: 'scale(1)' }, { transform: 'scale(1.12) rotate(-5deg)' }, { transform: 'scale(1)' }],
      { duration: 260, easing: 'ease-out' },
    );

  async function interact(step: Extract<InterludeStep, { kind: 'interact' }>): Promise<void> {
    const prompt = stage.querySelector<HTMLElement>('.prompt')!;
    const meter = prompt.querySelector<HTMLElement>('.meter')!;
    const doneBtn = prompt.querySelector<HTMLElement>('[data-done]')!;
    prompt.querySelector('.prompt-icon')!.textContent = PROMPT_ICON[step.action];
    prompt.querySelector('.prompt-text')!.textContent = step.prompt;
    meter.hidden = step.action !== 'blow' && step.action !== 'shout';
    prompt.hidden = false;
    void speak(step.prompt, 'sammy');

    const local = new AbortController();
    const onAbort = () => local.abort(signal.reason);
    signal.addEventListener('abort', onAbort, { once: true });
    const count = step.count ?? 1;
    const target = step.target ? actor(step.target) : stage;

    let detector: Promise<void>;
    switch (step.action) {
      case 'tap':
        detector = waitForTaps(target, count, local.signal, () => {
          kick(target);
          playSound('pop', 0.6);
          vibrate(30);
        });
        break;
      case 'shake':
        detector = waitForShakes(count, local.signal, () => {
          kick(actor('sammy'));
          vibrate(60);
        });
        break;
      case 'blow':
      case 'shout':
        detector = waitForLoudness(step.action, local.signal, (level) => {
          meter.querySelector('i')!.style.width = `${Math.round(level * 100)}%`;
        });
        break;
    }
    // Saknas mikrofon/sensor väntar vi bara på den vuxnas "Klart".
    const sensed = detector.catch((err) => {
      if (local.signal.aborted) throw err;
      return new Promise<void>(() => {});
    });
    const adult = waitForTaps(doneBtn, 1, local.signal);

    try {
      await Promise.race([sensed, adult]);
    } finally {
      local.abort('klart');
      signal.removeEventListener('abort', onAbort);
      // Undvik ohanterade avvisningar från den förlorande grenen.
      sensed.catch(() => {});
      adult.catch(() => {});
      prompt.hidden = true;
    }
    vibrate(120);
  }

  async function run(step: InterludeStep): Promise<void> {
    switch (step.kind) {
      case 'say': {
        const c = CHARACTERS[step.who];
        if (step.anim) setAnim(step.who, step.anim);
        bubble.textContent = `${c.name}: ${step.text}`;
        bubble.dataset.who = step.who;
        await speak(step.text, step.who);
        break;
      }
      case 'sound':
        playSound(step.sound);
        await sleep(SOUND_MS[step.sound], signal);
        break;
      case 'anim':
        setAnim(step.who, step.anim);
        if (step.ms) await sleep(step.ms, signal);
        break;
      case 'enter':
        actor(step.who).hidden = false;
        setAnim(step.who, `enter-${step.from ?? 'right'}`);
        await sleep(ENTER_MS, signal);
        setAnim(step.who, 'idle');
        break;
      case 'exit':
        setAnim(step.who, `exit-${step.to ?? 'right'}`);
        await sleep(ENTER_MS, signal);
        actor(step.who).hidden = true;
        break;
      case 'wait':
        await sleep(step.ms, signal);
        break;
      case 'interact':
        await interact(step);
        break;
      case 'reward':
        ctx.addRewards(step.delta);
        playSound(step.delta > 0 ? 'tada' : 'pop');
        break;
    }
  }

  const onAbort = () => stopSpeaking();
  signal.addEventListener('abort', onAbort, { once: true });
  try {
    for (const step of interlude.steps) {
      signal.throwIfAborted();
      await run(step);
    }
  } finally {
    signal.removeEventListener('abort', onAbort);
    for (const view of views.values()) view.dispose();
    stage.hidden = true;
    stage.innerHTML = '';
  }
}
