import { CARS, SavedProgress } from './types';

const STORAGE_KEY = 'neon-rush-3d-save-v1';

export function getDefaultProgress(): SavedProgress {
  return {
    bestScore: 0,
    bestDistance: 0,
    totalCoins: 50,
    totalDistance: 0,
    totalRaces: 0,
    trackBestScores: {
      'neon-city': 0,
      'sunset-highway': 0,
      'tropical-coast': 0,
    },
    selectedCarId: CARS[0].id,
    carColorOverrides: {},
    unlockedCarIds: CARS.filter((c) => c.unlockCost === 0).map((c) => c.id),
    selectedTrackId: 'neon-city',
    difficulty: 'normal',
    settings: {
      sfxEnabled: true,
      engineEnabled: true,
      musicEnabled: false,
      volume: 0.75,
      touchControls: 'auto',
    },
  };
}

export function loadProgress(): SavedProgress {
  const defaults = getDefaultProgress();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<SavedProgress>;
    return {
      ...defaults,
      ...parsed,
      trackBestScores: {
        ...defaults.trackBestScores,
        ...(parsed.trackBestScores ?? {}),
      },
      carColorOverrides: {
        ...(parsed.carColorOverrides ?? {}),
      },
      unlockedCarIds: Array.isArray(parsed.unlockedCarIds)
        ? Array.from(new Set([...defaults.unlockedCarIds, ...parsed.unlockedCarIds]))
        : defaults.unlockedCarIds,
      settings: {
        ...defaults.settings,
        ...(parsed.settings ?? {}),
      },
    };
  } catch (error) {
    console.warn('Unable to load saved game progress; using defaults.', error);
    return defaults;
  }
}

export function saveProgress(progress: SavedProgress): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch (error) {
    console.error('Unable to save game progress.', error);
  }
}

export function resetProgress(): SavedProgress {
  const fresh = getDefaultProgress();
  saveProgress(fresh);
  return fresh;
}
