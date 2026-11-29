import type { Interlude } from '../model';

/**
 * Mellanspel under promenaden. Ren data: lägg till fler här, eller ladda/generera
 * JSON i samma form (se Interlude i model.ts).
 */
export const INTERLUDES: Interlude[] = [
  {
    id: 'sammy-prutt',
    characters: ['sammy'],
    steps: [
      { kind: 'say', who: 'sammy', text: 'Sniff sniff … vänta lite …', anim: 'sniff' },
      { kind: 'wait', ms: 600 },
      { kind: 'sound', sound: 'fart' },
      { kind: 'anim', who: 'sammy', anim: 'jump', ms: 700 },
      { kind: 'say', who: 'sammy', text: 'Hoppsan! Det var inte jag! Det var nog en ekorre!', anim: 'idle' },
      { kind: 'interact', action: 'tap', target: 'sammy', count: 1, prompt: 'Håll för näsan och tryck på Sammy!' },
      { kind: 'say', who: 'sammy', text: 'Hihi! Kom, vi nosar vidare!' },
    ],
  },
  {
    id: 'ville-skrammer',
    characters: ['sammy', 'ville'],
    steps: [
      { kind: 'say', who: 'sammy', text: 'La la la, vad skönt att vara ute i skogen …' },
      { kind: 'enter', who: 'ville', from: 'right' },
      { kind: 'sound', sound: 'barkVille' },
      { kind: 'say', who: 'ville', text: 'BU! Voff voff!', anim: 'jump' },
      { kind: 'anim', who: 'sammy', anim: 'hide' },
      { kind: 'sound', sound: 'whine' },
      { kind: 'say', who: 'sammy', text: 'Aj aj aj, Ville skrämde mig!' },
      { kind: 'interact', action: 'tap', target: 'sammy', count: 3, prompt: 'Klappa Sammy tre gånger så att han blir lugn!' },
      { kind: 'anim', who: 'sammy', anim: 'idle' },
      { kind: 'say', who: 'sammy', text: 'Tack! Nu är jag modig igen.' },
      { kind: 'say', who: 'ville', text: 'Förlåt, Sammy! Jag ville bara leka!' },
      { kind: 'exit', who: 'ville', to: 'right' },
    ],
  },
  {
    id: 'sammy-somnar',
    characters: ['sammy'],
    steps: [
      { kind: 'say', who: 'sammy', text: 'Oj, vad trött jag blev … gääääsp …' },
      { kind: 'anim', who: 'sammy', anim: 'sleep' },
      { kind: 'sound', sound: 'snore' },
      { kind: 'interact', action: 'shake', count: 3, prompt: 'Sammy somnade! Skaka telefonen för att väcka honom!' },
      { kind: 'anim', who: 'sammy', anim: 'jump', ms: 600 },
      { kind: 'say', who: 'sammy', text: 'Va? Vad? Jag sov inte alls! Kom, vi letar!', anim: 'idle' },
    ],
  },
  {
    id: 'lov-pa-nosen',
    characters: ['sammy'],
    steps: [
      { kind: 'anim', who: 'sammy', anim: 'shake' },
      { kind: 'say', who: 'sammy', text: 'Atjoo! Det sitter ett löv på min nos!' },
      { kind: 'interact', action: 'blow', prompt: 'Blås bort lövet från Sammys nos!' },
      { kind: 'sound', sound: 'pop' },
      { kind: 'anim', who: 'sammy', anim: 'spin', ms: 800 },
      { kind: 'say', who: 'sammy', text: 'Tack! Nu kan jag nosa igen!', anim: 'idle' },
    ],
  },
  {
    id: 'ville-snor-kaka',
    characters: ['sammy', 'ville'],
    requires: { minRewards: 1 },
    steps: [
      { kind: 'enter', who: 'ville', from: 'left' },
      { kind: 'say', who: 'ville', text: 'Mmm, vad gott det luktar … pepparkakor!' },
      { kind: 'reward', delta: -1 },
      { kind: 'anim', who: 'ville', anim: 'run', ms: 500 },
      { kind: 'sound', sound: 'bark' },
      { kind: 'say', who: 'sammy', text: 'Ville! Det där var vår pepparkaka!', anim: 'jump' },
      { kind: 'interact', action: 'shout', prompt: 'Ropa "Ville, ge tillbaka!"' },
      { kind: 'say', who: 'ville', text: 'Okej då, här får du den tillbaka!', anim: 'idle' },
      { kind: 'reward', delta: 1 },
      { kind: 'exit', who: 'ville', to: 'left' },
      { kind: 'say', who: 'sammy', text: 'Puh! Kom, vi går vidare.' },
    ],
  },
  {
    id: 'sammy-svansen',
    characters: ['sammy'],
    steps: [
      { kind: 'say', who: 'sammy', text: 'Vad är det där som följer efter mig?!', anim: 'hide' },
      { kind: 'anim', who: 'sammy', anim: 'spin', ms: 800 },
      { kind: 'anim', who: 'sammy', anim: 'spin', ms: 800 },
      { kind: 'say', who: 'sammy', text: 'Hihi, det var ju min egen svans! Kan du snurra tre varv som jag?', anim: 'jump' },
      { kind: 'interact', action: 'tap', target: 'sammy', prompt: 'Snurra tre varv och tryck sedan på Sammy!' },
      { kind: 'say', who: 'sammy', text: 'Snurrigt! Nu vet jag åt vilket håll vi ska. Kom!', anim: 'idle' },
    ],
  },
  {
    id: 'ville-kurragomma',
    characters: ['sammy', 'ville'],
    steps: [
      { kind: 'enter', who: 'ville', from: 'right' },
      { kind: 'say', who: 'ville', text: 'Hej hej! Ska vi leka kurragömma? Blunda och räkna till fem!', anim: 'jump' },
      { kind: 'exit', who: 'ville', to: 'right' },
      { kind: 'wait', ms: 1500 },
      { kind: 'say', who: 'sammy', text: 'Var är Ville? Hjälp mig att ropa på honom!', anim: 'sniff' },
      { kind: 'interact', action: 'shout', prompt: 'Ropa "Ville, var är du?"' },
      { kind: 'enter', who: 'ville', from: 'left' },
      { kind: 'say', who: 'ville', text: 'Här är jag! Du hittade mig! Här får du en pepparkaka.', anim: 'jump' },
      { kind: 'reward', delta: 1 },
      { kind: 'say', who: 'sammy', text: 'Voff! Vad bra du är på kurragömma!', anim: 'jump' },
      { kind: 'exit', who: 'ville', to: 'right' },
    ],
  },
  {
    id: 'sammy-pinne',
    characters: ['sammy'],
    steps: [
      { kind: 'say', who: 'sammy', text: 'Titta! En jättefin pinne! Kan du också hitta en pinne?', anim: 'jump' },
      { kind: 'interact', action: 'tap', target: 'sammy', prompt: 'Hitta en pinne och tryck sedan på Sammy!' },
      { kind: 'say', who: 'sammy', text: 'Wow, vilken fin pinne! Nu är vi pinnkompisar!', anim: 'jump' },
      { kind: 'anim', who: 'sammy', anim: 'idle' },
    ],
  },
];

export function interludesFor(themeId: string): Interlude[] {
  return INTERLUDES.filter((i) => !i.themes || i.themes.includes(themeId));
}
