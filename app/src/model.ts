export interface LatLon {
  lat: number;
  lon: number;
}

/**
 * Största radie för när en station räknas som nådd. Den faktiska radien följer
 * GPS-noggrannheten men hålls mellan MIN_RADIUS_M och stationens radiusM.
 */
export const DEFAULT_RADIUS_M = 12;
export const MIN_RADIUS_M = 6;
/** Stationer närmare än så här blir "framme direkt". */
export const MIN_STATION_SPACING_M = 30;

export interface Station {
  id: string;
  pos: LatLon;
  radiusM: number;
  challengeId: string;
}

export type TreasureKind = 'present' | 'stone' | 'egg' | 'custom';

export interface Treasure {
  kind: TreasureKind;
  pos: LatLon;
  radiusM: number;
  /** Foto på gömstället som ledtråd (IndexedDB-id). */
  hintPhotoId?: string;
}

export interface Hunt {
  id: string;
  title: string;
  themeId: string;
  /** Där den vuxna stod när jakten skapades (antas vara starten). */
  startPos?: LatLon;
  stations: Station[];
  treasure: Treasure;
  createdAt: string;
}

// Mellanspel: små händelser under promenaden. Ren data (JSON-kompatibel),
// så att nya händelser kan skrivas för hand eller genereras automatiskt.

export type CharacterId = 'sammy' | 'ville';

export interface VoiceStyle {
  pitch: number;
  rate: number;
}

export type ActorAnim = 'idle' | 'sniff' | 'jump' | 'hide' | 'sleep' | 'shake' | 'run' | 'spin';

export type SoundId = 'bark' | 'barkVille' | 'sniff' | 'fart' | 'snore' | 'whine' | 'pop' | 'tada';

/** Vad barnet gör med telefonen. */
export type InteractAction = 'tap' | 'shake' | 'blow' | 'shout';

export type InterludeStep =
  | { kind: 'say'; who: CharacterId; text: string; anim?: ActorAnim }
  | { kind: 'sound'; sound: SoundId }
  | { kind: 'anim'; who: CharacterId; anim: ActorAnim; ms?: number }
  | { kind: 'enter'; who: CharacterId; from?: 'left' | 'right' }
  | { kind: 'exit'; who: CharacterId; to?: 'left' | 'right' }
  | { kind: 'wait'; ms: number }
  | { kind: 'interact'; action: InteractAction; prompt: string; target?: CharacterId; count?: number }
  | { kind: 'reward'; delta: number };

export interface Interlude {
  id: string;
  /** Figurer som är med. Sammy syns från början, övriga kommer in med 'enter'. */
  characters: CharacterId[];
  themes?: string[];
  /** Relativ sannolikhet (standard 1). */
  weight?: number;
  requires?: { minRewards?: number };
  steps: InterludeStep[];
}

export type ChallengeType = 'movement' | 'riddle' | 'find' | 'sing' | 'sound';

export interface Challenge {
  id: string;
  type: ChallengeType;
  /** Kort text för den vuxna. */
  title: string;
  /** Bild som visar vad man ska göra (emoji tills riktig grafik finns). */
  icon: string;
  /** Det Sammy säger. */
  line: string;
  ageMin: number;
  ageMax: number;
  /** Teman där utmaningen passar. Saknas = alla. */
  themes?: string[];
  /** Gåta med bildval: barnet pekar på rätt bild. */
  answers?: { icon: string; correct: boolean }[];
}

export interface Theme {
  id: string;
  name: string;
  /** Utstyrsel för figurerna, t.ex. 'jul' = tomteluva. */
  skin?: string;
  /** Texterna kan innehålla {skatt}, {Skatt} och {enSkatt}. */
  intro: string;
  arrive: string[];
  praise: string[];
  next: string;
  treasureNear: string;
  treasureFound: string;
  rewardIcon: string;
  rewardName: string;
}

export interface TreasureInfo {
  name: string;
  indefinite: string;
  icon: string;
}

export const newId = (): string => crypto.randomUUID();
