import type { Theme, TreasureInfo, TreasureKind } from '../model';
import { cap } from '../util';

/** Sägs när barnet ber om ledtrådsfotot vid skatten. */
export const HINT_PHOTO_LINE = 'Titta på bilden! Där någonstans är den!';

export const THEMES: Theme[] = [
  {
    id: 'jul',
    name: 'Jul',
    skin: 'jul',
    intro:
      'Voff! Hej, det är jag, Sammy! Tomten tappade {enSkatt} när han åkte förbi i natt. Kan du hjälpa mig att nosa upp den? Kom, vi går och letar!',
    arrive: ['Voff! Här luktar det spännande!', 'Sniff sniff… här är något!', 'Voff voff! Här ska vi stanna!'],
    praise: [
      'Wow, vad duktig du är! Här får du en pepparkaka!',
      'Voff voff! Det var det bästa jag har sett! En pepparkaka till dig!',
      'Jättebra! Tomten skulle bli så stolt! Du får en pepparkaka!',
    ],
    next: 'Kom, nu nosar vi vidare!',
    treasureNear: 'Sniff sniff! {Skatt} är HÄR någonstans! Hjälp mig att leta!',
    treasureFound: 'Voff voff voff! Du hittade {skatt}! Du är världens bästa spårhund!',
    rewardIcon: '🍪',
    rewardName: 'pepparkakor',
  },
];

export const TREASURES: Record<TreasureKind, TreasureInfo> = {
  present: { name: 'julklappen', indefinite: 'en julklapp', icon: '🎁' },
  stone: { name: 'stenen', indefinite: 'en sten', icon: '🪨' },
  egg: { name: 'påskägget', indefinite: 'ett påskägg', icon: '🥚' },
  custom: { name: 'skatten', indefinite: 'en skatt', icon: '💎' },
};

export function getTheme(id: string): Theme {
  return THEMES.find((t) => t.id === id) ?? THEMES[0];
}

export function fillText(text: string, treasure: TreasureInfo): string {
  return text
    .replaceAll('{Skatt}', cap(treasure.name))
    .replaceAll('{skatt}', treasure.name)
    .replaceAll('{enSkatt}', treasure.indefinite);
}
