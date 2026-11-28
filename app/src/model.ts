export interface LatLon {
  lat: number;
  lon: number;
}

/** Standardradie för när en station räknas som nådd. GPS:en ger ±5–15 m. */
export const DEFAULT_RADIUS_M = 15;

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
  stations: Station[];
  treasure: Treasure;
  createdAt: string;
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
