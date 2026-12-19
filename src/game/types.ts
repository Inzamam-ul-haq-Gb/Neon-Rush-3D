export type ScreenMode =
  | 'loading'
  | 'menu'
  | 'playing'
  | 'paused'
  | 'gameover'
  | 'garage'
  | 'tracks'
  | 'settings';

export type TrackId = 'neon-city' | 'sunset-highway' | 'tropical-coast';

export type DifficultyId = 'easy' | 'normal' | 'hard' | 'extreme';

export type CarBodyStyle = 'apex' | 'phantom' | 'viper' | 'solar';

export type TouchControlsMode = 'auto' | 'always' | 'off';

export interface CarSpec {
  id: string;
  name: string;
  tagline: string;
  bodyStyle: CarBodyStyle;
  primaryColor: string;
  accentColor: string;
  rimColor: string;
  underglowColor: string;
  // Normalized stats 1..100 for UI bars
  topSpeedStat: number;
  accelStat: number;
  handlingStat: number;
  nitroStat: number;
  // Real physics multipliers
  maxSpeed: number; // units/sec (~km/h / 3.6 scaled)
  acceleration: number;
  handling: number;
  nitroCapacity: number; // seconds-equivalent
  nitroPower: number;
  unlockCost: number; // 0 = free immediately
}

export interface TrackSpec {
  id: TrackId;
  name: string;
  subtitle: string;
  description: string;
  accentGradient: string;
  badgeColor: string;
  skyTop: string;
  skyHorizon: string;
  fogColor: string;
  fogNear: number;
  fogFar: number;
  roadTint: string;
  laneColor: string;
  curbA: string;
  curbB: string;
  ambientSky: string;
  ambientGround: string;
  keyLightColor: string;
  keyLightIntensity: number;
  rimLightColor: string;
  rimLightIntensity: number;
  exposure: number;
  speedBonus: number;
}

export interface DifficultySpec {
  id: DifficultyId;
  name: string;
  speedMultiplier: number;
  trafficDensity: number;
  scoreMultiplier: number;
  accentColor: string;
}

export interface AudioSettings {
  sfxEnabled: boolean;
  engineEnabled: boolean;
  musicEnabled: boolean;
  volume: number; // 0..1
  touchControls: TouchControlsMode;
}

export interface SavedProgress {
  bestScore: number;
  bestDistance: number;
  totalCoins: number;
  totalDistance: number;
  totalRaces: number;
  trackBestScores: Record<TrackId, number>;
  selectedCarId: string;
  carColorOverrides: Record<string, string>;
  unlockedCarIds: string[];
  selectedTrackId: TrackId;
  difficulty: DifficultyId;
  settings: AudioSettings;
}

export interface HudSnapshot {
  speedKmh: number;
  maxSpeedKmh: number;
  distanceMeters: number;
  score: number;
  coinsRun: number;
  totalCoins: number;
  nitro: number; // 0..100
  nitroActive: boolean;
  level: number;
  combo: number;
  nearMissCount: number;
  shieldActive: boolean;
  countdown: number; // 3, 2, 1, 0 (GO/hidden)
}

export interface GameEventToast {
  id: number;
  label: string;
  color: string;
}

export interface RaceSummary {
  score: number;
  distanceMeters: number;
  coinsCollected: number;
  maxSpeedKmh: number;
  nearMisses: number;
  levelReached: number;
  isNewBest: boolean;
  trackBest: number;
  trackId: TrackId;
  difficulty: DifficultyId;
}

export const CAR_LIVERY_SWATCHES = [
  { name: 'Electric Cyan', hex: '#00E5FF' },
  { name: 'Hot Pink', hex: '#FF3D9A' },
  { name: 'Neon Purple', hex: '#8B5CF6' },
  { name: 'Sunset Orange', hex: '#FF8A00' },
  { name: 'Solar Yellow', hex: '#FFE44D' },
  { name: 'Pure White', hex: '#F4F7FF' },
  { name: 'Crimson Velocity', hex: '#FF2E54' },
  { name: 'Emerald Turbo', hex: '#10F5A0' },
];

export const CARS: CarSpec[] = [
  {
    id: 'cyan-apex',
    name: 'Apex GT',
    tagline: 'Balanced cyber coupe built for razor-clean lane swaps.',
    bodyStyle: 'apex',
    primaryColor: '#00E5FF',
    accentColor: '#10152E',
    rimColor: '#E2F8FF',
    underglowColor: '#00E5FF',
    topSpeedStat: 82,
    accelStat: 80,
    handlingStat: 88,
    nitroStat: 78,
    maxSpeed: 64,
    acceleration: 28,
    handling: 18.5,
    nitroCapacity: 100,
    nitroPower: 1.44,
    unlockCost: 0,
  },
  {
    id: 'magenta-phantom',
    name: 'Phantom R',
    tagline: 'Widebody drift predator with blistering corner snap.',
    bodyStyle: 'phantom',
    primaryColor: '#FF3D9A',
    accentColor: '#FFE44D',
    rimColor: '#FFD6EA',
    underglowColor: '#FF3D9A',
    topSpeedStat: 88,
    accelStat: 86,
    handlingStat: 82,
    nitroStat: 85,
    maxSpeed: 68,
    acceleration: 31,
    handling: 17.5,
    nitroCapacity: 108,
    nitroPower: 1.48,
    unlockCost: 0,
  },
  {
    id: 'solar-viper',
    name: 'Solar Viper',
    tagline: 'Long-nose hypercar tuned for sustained top-end nitro.',
    bodyStyle: 'viper',
    primaryColor: '#FF8A00',
    accentColor: '#10152E',
    rimColor: '#FFE44D',
    underglowColor: '#FFE44D',
    topSpeedStat: 94,
    accelStat: 78,
    handlingStat: 80,
    nitroStat: 94,
    maxSpeed: 72,
    acceleration: 27.5,
    handling: 16.8,
    nitroCapacity: 120,
    nitroPower: 1.52,
    unlockCost: 0,
  },
  {
    id: 'ultra-nova',
    name: 'Nova X9',
    tagline: 'Prototype halo racer with max velocity and quad thrusters.',
    bodyStyle: 'solar',
    primaryColor: '#8B5CF6',
    accentColor: '#00E5FF',
    rimColor: '#00E5FF',
    underglowColor: '#8B5CF6',
    topSpeedStat: 98,
    accelStat: 96,
    handlingStat: 95,
    nitroStat: 98,
    maxSpeed: 76,
    acceleration: 35,
    handling: 20.0,
    nitroCapacity: 130,
    nitroPower: 1.56,
    unlockCost: 120,
  },
];

export const TRACKS: TrackSpec[] = [
  {
    id: 'neon-city',
    name: 'Neon City',
    subtitle: 'Midnight Metropolis',
    description: 'High-speed elevated expressway weaving through glowing towers and light-bridges.',
    accentGradient: 'from-[#00E5FF] via-[#8B5CF6] to-[#FF3D9A]',
    badgeColor: '#00E5FF',
    skyTop: '#0F1538',
    skyHorizon: '#4A1F7A',
    fogColor: '#2A1854',
    fogNear: 75,
    fogFar: 260,
    roadTint: '#1D2240',
    laneColor: '#00E5FF',
    curbA: '#00E5FF',
    curbB: '#FF3D9A',
    ambientSky: '#7C9CFF',
    ambientGround: '#2A1040',
    keyLightColor: '#D6ECFF',
    keyLightIntensity: 2.1,
    rimLightColor: '#FF3D9A',
    rimLightIntensity: 2.2,
    exposure: 1.15,
    speedBonus: 1.0,
  },
  {
    id: 'sunset-highway',
    name: 'Sunset Highway',
    subtitle: 'Golden Canyon Run',
    description: 'Warm desert interstate framed by glowing crimson mesas, palms, and a blazing sun.',
    accentGradient: 'from-[#FFE44D] via-[#FF8A00] to-[#FF3D9A]',
    badgeColor: '#FF8A00',
    skyTop: '#321B54',
    skyHorizon: '#FF7D3B',
    fogColor: '#E86A42',
    fogNear: 85,
    fogFar: 290,
    roadTint: '#32293B',
    laneColor: '#FFE44D',
    curbA: '#FF8A00',
    curbB: '#FFFFFF',
    ambientSky: '#FFB77D',
    ambientGround: '#4A2438',
    keyLightColor: '#FFE2A8',
    keyLightIntensity: 2.6,
    rimLightColor: '#FF4F8B',
    rimLightIntensity: 1.8,
    exposure: 1.12,
    speedBonus: 1.08,
  },
  {
    id: 'tropical-coast',
    name: 'Tropical Coast',
    subtitle: 'Azure Bay Drive',
    description: 'Bright coastal boulevard hugging sparkling turquoise water and sunlit emerald hills.',
    accentGradient: 'from-[#00E5FF] via-[#27E8A7] to-[#FFE44D]',
    badgeColor: '#27E8A7',
    skyTop: '#1687E8',
    skyHorizon: '#8AF0FF',
    fogColor: '#76E2F5',
    fogNear: 95,
    fogFar: 320,
    roadTint: '#3A4352',
    laneColor: '#FFFFFF',
    curbA: '#FF3D9A',
    curbB: '#FFE44D',
    ambientSky: '#C4F3FF',
    ambientGround: '#3E825A',
    keyLightColor: '#FFF7DF',
    keyLightIntensity: 2.8,
    rimLightColor: '#00E5FF',
    rimLightIntensity: 1.4,
    exposure: 1.06,
    speedBonus: 1.04,
  },
];

export const DIFFICULTIES: DifficultySpec[] = [
  {
    id: 'easy',
    name: 'Easy',
    speedMultiplier: 0.86,
    trafficDensity: 0.72,
    scoreMultiplier: 0.85,
    accentColor: '#27E8A7',
  },
  {
    id: 'normal',
    name: 'Normal',
    speedMultiplier: 1.0,
    trafficDensity: 1.0,
    scoreMultiplier: 1.0,
    accentColor: '#00E5FF',
  },
  {
    id: 'hard',
    name: 'Hard',
    speedMultiplier: 1.16,
    trafficDensity: 1.24,
    scoreMultiplier: 1.35,
    accentColor: '#FF8A00',
  },
  {
    id: 'extreme',
    name: 'Extreme',
    speedMultiplier: 1.3,
    trafficDensity: 1.48,
    scoreMultiplier: 1.75,
    accentColor: '#FF3D9A',
  },
];

export const LANE_COUNT = 4;
export const LANE_WIDTH = 3.2;
export const ROAD_WIDTH = LANE_COUNT * LANE_WIDTH; // 12.8 units
export const LANE_CENTERS = [-4.8, -1.6, 1.6, 4.8];

export function getCarById(id: string): CarSpec {
  return CARS.find((c) => c.id === id) ?? CARS[0];
}

export function getTrackById(id: TrackId): TrackSpec {
  return TRACKS.find((t) => t.id === id) ?? TRACKS[0];
}

export function getDifficultyById(id: DifficultyId): DifficultySpec {
  return DIFFICULTIES.find((d) => d.id === id) ?? DIFFICULTIES[1];
}
