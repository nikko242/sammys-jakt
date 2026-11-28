import type { Challenge } from '../model';

/** Startbiblioteket. Sammy säger "line", den vuxna ser "title". */
export const CHALLENGES: Challenge[] = [
  {
    id: 'ren-hopp', type: 'movement', icon: '🦌', title: 'Hoppa som en ren – 5 hopp',
    line: 'Voff! Kan du hoppa som en ren? Fem stora hopp! Jag räknar med dig!',
    ageMin: 3, ageMax: 7,
  },
  {
    id: 'ett-ben', type: 'movement', icon: '🦩', title: 'Stå på ett ben och räkna till fem',
    line: 'Kan du stå på ett ben medan vi räknar till fem? Wobbel wobbel!',
    ageMin: 3, ageMax: 7,
  },
  {
    id: 'snurra', type: 'movement', icon: '🌀', title: 'Snurra tre varv',
    line: 'Nu ska vi snurra som snöflingor! Tre varv runt, runt, runt!',
    ageMin: 3, ageMax: 7,
  },
  {
    id: 'tomtesmyg', type: 'movement', icon: '🤫', title: 'Smyg som en tomte tio steg',
    line: 'Pssst! Tomtar smyger alltid tyst, tyst. Kan du smyga tio steg utan att det hörs?',
    ageMin: 3, ageMax: 7,
  },
  {
    id: 'kramtrad', type: 'movement', icon: '🌲', title: 'Krama ett träd',
    line: 'Hitta ett träd och ge det en jättestor kram! Träden gillar kramar.',
    ageMin: 3, ageMax: 7,
  },
  {
    id: 'hitta-rott', type: 'find', icon: '🔴', title: 'Hitta något rött',
    line: 'Tomten älskar rött! Kan du hitta något som är rött?',
    ageMin: 3, ageMax: 7,
  },
  {
    id: 'hitta-pinne', type: 'find', icon: '🪵', title: 'Hitta en pinne lika lång som armen',
    line: 'Jag älskar pinnar! Kan du hitta en pinne som är lika lång som din arm?',
    ageMin: 3, ageMax: 7,
  },
  {
    id: 'hitta-sten', type: 'find', icon: '🪨', title: 'Hitta en rund sten',
    line: 'Kan du hitta en sten som är alldeles rund? Som en liten snöboll!',
    ageMin: 3, ageMax: 7,
  },
  {
    id: 'sjung', type: 'sing', icon: '🎵', title: 'Sjung en julsång',
    line: 'Jag vill höra en julsång! Kan du sjunga för mig? Jag skäller med!',
    ageMin: 3, ageMax: 7, themes: ['jul'],
  },
  {
    id: 'skall', type: 'sound', icon: '🐶', title: 'Skäll som en hund',
    line: 'Kan du skälla som en riktig hund? Voff voff! Nu du! Högre!',
    ageMin: 3, ageMax: 7,
  },
  {
    id: 'gata-ren', type: 'riddle', icon: '❓', title: 'Gåta: vem drar tomtens släde?',
    line: 'En gåta! Jag har horn och drar tomtens släde genom luften. Vem är jag? Peka på rätt bild!',
    ageMin: 3, ageMax: 7, themes: ['jul'],
    answers: [{ icon: '🐄', correct: false }, { icon: '🦌', correct: true }, { icon: '🐇', correct: false }],
  },
  {
    id: 'gata-snogubbe', type: 'riddle', icon: '❓', title: 'Gåta: vit och kall med morotsnäsa',
    line: 'En gåta! Jag är vit och kall och har en morot till näsa. Vem är jag? Peka på rätt bild!',
    ageMin: 3, ageMax: 7, themes: ['jul'],
    answers: [{ icon: '🐻‍❄️', correct: false }, { icon: '🎄', correct: false }, { icon: '⛄', correct: true }],
  },
  {
    id: 'gata-tomte', type: 'riddle', icon: '❓', title: 'Gåta: röd luva och julklappar',
    line: 'En gåta! Jag har röd luva, vitt skägg och delar ut julklappar. Vem är jag? Peka på rätt bild!',
    ageMin: 3, ageMax: 7, themes: ['jul'],
    answers: [{ icon: '🎅', correct: true }, { icon: '🧚', correct: false }, { icon: '🐸', correct: false }],
  },
];

export const WRONG_ANSWER = ['Hmm, nej, försök igen!', 'Nästan! Titta en gång till!', 'Voff? Den där tror jag inte på. Försök igen!'];

export function getChallenge(id: string): Challenge {
  return CHALLENGES.find((c) => c.id === id) ?? CHALLENGES[0];
}

export function challengesFor(themeId: string): Challenge[] {
  return CHALLENGES.filter((c) => !c.themes || c.themes.includes(themeId));
}
