import { useCallback, useEffect, useRef, useState } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import {
  AudioSettings,
  CARS,
  CarSpec,
  DifficultyId,
  GameEventToast,
  HudSnapshot,
  RaceSummary,
  SavedProgress,
  ScreenMode,
  TrackId,
  getCarById,
  getDifficultyById,
  getTrackById,
} from './game/types';
import { loadProgress, resetProgress, saveProgress } from './game/storage';
import { SoundEngine } from './game/audio';
import { InputState, NeonRushEngine } from './game/engine';
import { MainMenu } from './components/MainMenu';
import { GameHUD } from './components/GameHUD';
import { GarageModal } from './components/GarageModal';
import { TrackSelectModal } from './components/TrackSelectModal';
import { SettingsModal } from './components/SettingsModal';
import { PauseModal } from './components/PauseModal';
import { GameOverModal } from './components/GameOverModal';

const INITIAL_HUD: HudSnapshot = {
  speedKmh: 0,
  maxSpeedKmh: 280,
  distanceMeters: 0,
  score: 0,
  coinsRun: 0,
  totalCoins: 50,
  nitro: 100,
  nitroActive: false,
  level: 1,
  combo: 1,
  nearMissCount: 0,
  shieldActive: false,
  countdown: 0,
};

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<NeonRushEngine | null>(null);
  const soundRef = useRef<SoundEngine | null>(null);
  const screenRef = useRef<ScreenMode>('loading');
  const prevScreenRef = useRef<ScreenMode>('menu');
  const progressRef = useRef<SavedProgress>(loadProgress());
  const keysRef = useRef<InputState>({
    left: false,
    right: false,
    up: false,
    down: false,
    nitro: false,
  });

  const [progress, setProgress] = useState<SavedProgress>(() => progressRef.current);
  const [screen, setScreen] = useState<ScreenMode>('loading');
  const [hud, setHud] = useState<HudSnapshot>(() => ({
    ...INITIAL_HUD,
    totalCoins: progressRef.current.totalCoins,
  }));
  const [toasts, setToasts] = useState<GameEventToast[]>([]);
  const [summary, setSummary] = useState<RaceSummary | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [isTouchDevice, setIsTouchDevice] = useState<boolean>(false);
  const [previewCarId, setPreviewCarId] = useState<string>(progressRef.current.selectedCarId);

  const commitProgress = useCallback((updater: (prev: SavedProgress) => SavedProgress) => {
    setProgress((prev) => {
      const next = updater(prev);
      progressRef.current = next;
      saveProgress(next);
      return next;
    });
  }, []);

  const navigate = useCallback((next: ScreenMode) => {
    prevScreenRef.current = screenRef.current;
    screenRef.current = next;
    setScreen(next);
    engineRef.current?.setScreen(next);
  }, []);

  const pushToast = useCallback((toast: GameEventToast) => {
    setToasts((prev) => [...prev.slice(-2), toast]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== toast.id));
    }, 1100);
  }, []);

  // Detect coarse pointer / narrow mobile width for auto touch controls
  useEffect(() => {
    const checkTouch = () => {
      const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
      setIsTouchDevice(coarse || window.innerWidth < 768);
    };
    checkTouch();
    window.addEventListener('resize', checkTouch);
    return () => window.removeEventListener('resize', checkTouch);
  }, []);

  // Mount Three.js engine once
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const sound = new SoundEngine();
    sound.setSettings(progressRef.current.settings);
    soundRef.current = sound;

    let engine: NeonRushEngine | null = null;
    try {
      const saved = progressRef.current;
      const car = getCarById(saved.selectedCarId);
      const track = getTrackById(saved.selectedTrackId);
      const diff = getDifficultyById(saved.difficulty);

      engine = new NeonRushEngine(
        container,
        car,
        saved.carColorOverrides[car.id],
        track,
        diff,
        saved.totalCoins,
        sound,
        {
          onHudUpdate: (snapshot) => setHud(snapshot),
          onToast: (toast) => pushToast(toast),
          onReady: () => {
            screenRef.current = 'menu';
            setScreen('menu');
          },
          onContextLost: () => {
            setWebglError('Graphics context was lost. Please reload to continue racing.');
          },
          onGameOver: (rawSummary) => {
            const current = progressRef.current;
            const prevBest = current.bestScore;
            const prevTrackBest = current.trackBestScores[rawSummary.trackId] ?? 0;
            const isNewBest = rawSummary.score > prevBest;
            const trackBest = Math.max(prevTrackBest, rawSummary.score);

            const finalSummary: RaceSummary = {
              ...rawSummary,
              isNewBest,
              trackBest,
            };

            commitProgress((prev) => ({
              ...prev,
              bestScore: Math.max(prev.bestScore, rawSummary.score),
              bestDistance: Math.max(prev.bestDistance, rawSummary.distanceMeters),
              totalCoins: prev.totalCoins + rawSummary.coinsCollected,
              totalDistance: prev.totalDistance + rawSummary.distanceMeters,
              totalRaces: prev.totalRaces + 1,
              trackBestScores: {
                ...prev.trackBestScores,
                [rawSummary.trackId]: trackBest,
              },
            }));

            setSummary(finalSummary);
            screenRef.current = 'gameover';
            setScreen('gameover');
          },
        },
      );

      engineRef.current = engine;
    } catch {
      setWebglError('3D graphics could not be initialized on this browser. Please ensure WebGL is enabled.');
    }

    return () => {
      engine?.dispose();
      engineRef.current = null;
      sound.dispose();
      soundRef.current = null;
    };
  }, [commitProgress, pushToast]);

  // Ensure valid unlocked car when entering/leaving garage
  const revertPreviewCarIfLocked = useCallback(() => {
    const saved = progressRef.current;
    const active = getCarById(saved.selectedCarId);
    setPreviewCarId(active.id);
    engineRef.current?.loadPlayerCar(active, saved.carColorOverrides[active.id]);
  }, []);

  const handleStartRace = useCallback(() => {
    soundRef.current?.playButton();
    const saved = progressRef.current;
    const car = getCarById(saved.selectedCarId);
    engineRef.current?.loadPlayerCar(car, saved.carColorOverrides[car.id]);
    engineRef.current?.setTotalCoins(saved.totalCoins);
    setSummary(null);
    setToasts([]);
    screenRef.current = 'playing';
    setScreen('playing');
    engineRef.current?.startRace();
  }, []);

  const handlePause = useCallback(() => {
    if (screenRef.current === 'playing') {
      soundRef.current?.playButton();
      navigate('paused');
    } else if (screenRef.current === 'paused') {
      soundRef.current?.playButton();
      navigate('playing');
    }
  }, [navigate]);

  const handleTouchInput = useCallback((partial: Partial<InputState>) => {
    soundRef.current?.unlock();
    keysRef.current = { ...keysRef.current, ...partial };
    engineRef.current?.setInput(keysRef.current);
  }, []);

  // Keyboard bindings
  useEffect(() => {
    const updateKey = (code: string, pressed: boolean, e: KeyboardEvent) => {
      const activeScreen = screenRef.current;

      if (pressed && (code === 'Escape' || code === 'KeyP')) {
        if (activeScreen === 'playing' || activeScreen === 'paused') {
          e.preventDefault();
          handlePause();
          return;
        }
        if (activeScreen === 'garage') {
          revertPreviewCarIfLocked();
          navigate('menu');
          return;
        }
        if (activeScreen === 'tracks' || activeScreen === 'settings') {
          navigate(activeScreen === 'settings' && prevScreenRef.current === 'paused' ? 'paused' : 'menu');
          return;
        }
      }

      if (pressed && code === 'KeyR' && (activeScreen === 'paused' || activeScreen === 'gameover')) {
        e.preventDefault();
        handleStartRace();
        return;
      }

      if (activeScreen !== 'playing') return;

      let matched = true;
      switch (code) {
        case 'ArrowLeft':
        case 'KeyA':
          keysRef.current.left = pressed;
          break;
        case 'ArrowRight':
        case 'KeyD':
          keysRef.current.right = pressed;
          break;
        case 'ArrowUp':
        case 'KeyW':
          keysRef.current.up = pressed;
          break;
        case 'ArrowDown':
        case 'KeyS':
          keysRef.current.down = pressed;
          break;
        case 'Space':
          keysRef.current.nitro = pressed;
          break;
        default:
          matched = false;
      }

      if (matched) {
        e.preventDefault();
        engineRef.current?.setInput(keysRef.current);
      }
    };

    const onKeyDown = (e: KeyboardEvent) => updateKey(e.code, true, e);
    const onKeyUp = (e: KeyboardEvent) => updateKey(e.code, false, e);
    const onBlur = () => {
      keysRef.current = { left: false, right: false, up: false, down: false, nitro: false };
      engineRef.current?.setInput(keysRef.current);
    };

    window.addEventListener('keydown', onKeyDown, { passive: false });
    window.addEventListener('keyup', onKeyUp, { passive: false });
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [handlePause, handleStartRace, navigate, revertPreviewCarIfLocked]);

  // Garage handlers
  const handleSelectCar = useCallback(
    (car: CarSpec) => {
      soundRef.current?.playButton();
      setPreviewCarId(car.id);
      const override = progressRef.current.carColorOverrides[car.id];
      engineRef.current?.loadPlayerCar(car, override);
      if (progressRef.current.unlockedCarIds.includes(car.id)) {
        commitProgress((prev) => ({ ...prev, selectedCarId: car.id }));
      }
    },
    [commitProgress],
  );

  const handleBuyCar = useCallback(
    (car: CarSpec) => {
      const current = progressRef.current;
      if (current.unlockedCarIds.includes(car.id) || current.totalCoins < car.unlockCost) return;
      soundRef.current?.playLevelUp();
      commitProgress((prev) => ({
        ...prev,
        totalCoins: prev.totalCoins - car.unlockCost,
        unlockedCarIds: [...prev.unlockedCarIds, car.id],
        selectedCarId: car.id,
      }));
      engineRef.current?.setTotalCoins(current.totalCoins - car.unlockCost);
    },
    [commitProgress],
  );

  const handleChangeCarColor = useCallback(
    (carId: string, hex: string) => {
      soundRef.current?.playButton();
      commitProgress((prev) => ({
        ...prev,
        carColorOverrides: {
          ...prev.carColorOverrides,
          [carId]: hex,
        },
      }));
      if (previewCarId === carId || progressRef.current.selectedCarId === carId) {
        engineRef.current?.setCarColor(hex);
      }
    },
    [commitProgress, previewCarId],
  );

  // Track & difficulty handlers
  const handleSelectTrack = useCallback(
    (trackId: TrackId) => {
      soundRef.current?.playButton();
      commitProgress((prev) => ({ ...prev, selectedTrackId: trackId }));
      engineRef.current?.loadTrack(getTrackById(trackId));
    },
    [commitProgress],
  );

  const handleSelectDifficulty = useCallback(
    (diffId: DifficultyId) => {
      soundRef.current?.playButton();
      commitProgress((prev) => ({ ...prev, difficulty: diffId }));
      engineRef.current?.setDifficulty(getDifficultyById(diffId));
    },
    [commitProgress],
  );

  // Settings handlers
  const handleUpdateSettings = useCallback(
    (next: AudioSettings) => {
      commitProgress((prev) => ({ ...prev, settings: next }));
      soundRef.current?.setSettings(next);
      engineRef.current?.updateAudioSettings(next);
    },
    [commitProgress],
  );

  const handleResetProgress = useCallback(() => {
    soundRef.current?.playButton();
    const fresh = resetProgress();
    progressRef.current = fresh;
    setProgress(fresh);
    setPreviewCarId(fresh.selectedCarId);
    soundRef.current?.setSettings(fresh.settings);
    engineRef.current?.loadTrack(getTrackById(fresh.selectedTrackId));
    engineRef.current?.loadPlayerCar(getCarById(fresh.selectedCarId));
    engineRef.current?.setDifficulty(getDifficultyById(fresh.difficulty));
    engineRef.current?.setTotalCoins(fresh.totalCoins);
  }, []);

  const showTouchControls =
    progress.settings.touchControls === 'always' ||
    (progress.settings.touchControls === 'auto' && isTouchDevice);

  const activeTrack = getTrackById(progress.selectedTrackId);
  const activeDiff = getDifficultyById(progress.difficulty);

  // Pass preview car into Garage view cleanly so locked cars can be inspected
  const garageProgress: SavedProgress = {
    ...progress,
    selectedCarId: CARS.some((c) => c.id === previewCarId) ? previewCarId : progress.selectedCarId,
  };

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-[#10152E]">
      {/* Dedicated isolated WebGL canvas container */}
      <div ref={mountRef} className="absolute inset-0 h-full w-full" />

      {/* Graceful WebGL fallback */}
      {webglError && (
        <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-gradient-to-br from-[#10152E] via-[#261654] to-[#4A1250] p-6 text-center">
          <AlertTriangle className="h-14 w-14 text-[#FFE44D]" />
          <h1 className="font-display mt-4 text-3xl font-extrabold italic text-white">
            NEON RUSH 3D
          </h1>
          <p className="mt-2 max-w-md text-sm text-white/80">{webglError}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-6 flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#00E5FF] to-[#8B5CF6] px-6 py-3 font-bold text-white"
          >
            <RefreshCw className="h-4 w-4" />
            <span>Reload Game</span>
          </button>
        </div>
      )}

      {/* Loading screen */}
      {screen === 'loading' && !webglError && (
        <div className="absolute inset-0 z-40 flex flex-col items-center justify-center bg-gradient-to-br from-[#10152E] via-[#221652] to-[#4B1456]">
          <div className="animate-float-slow text-center">
            <h1 className="font-display text-5xl font-extrabold italic tracking-tight sm:text-7xl">
              <span className="bg-gradient-to-r from-[#00E5FF] via-white to-[#FF3D9A] bg-clip-text text-transparent">
                NEON RUSH
              </span>{' '}
              <span className="rounded-xl bg-gradient-to-br from-[#FF3D9A] to-[#FF8A00] px-3 py-0.5 text-3xl not-italic text-white sm:text-4xl">
                3D
              </span>
            </h1>
            <p className="mt-4 text-sm font-semibold tracking-wider text-[#00E5FF]">
              Warming up engines...
            </p>
            <div className="mx-auto mt-5 h-1.5 w-52 overflow-hidden rounded-full bg-white/15">
              <div className="h-full w-2/3 rounded-full bg-gradient-to-r from-[#00E5FF] via-[#8B5CF6] to-[#FF3D9A]" />
            </div>
          </div>
        </div>
      )}

      {/* Main Menu */}
      {screen === 'menu' && (
        <MainMenu
          progress={progress}
          track={activeTrack}
          difficulty={activeDiff}
          onPlay={handleStartRace}
          onOpenGarage={() => {
            soundRef.current?.playButton();
            setPreviewCarId(progress.selectedCarId);
            navigate('garage');
          }}
          onOpenTracks={() => {
            soundRef.current?.playButton();
            navigate('tracks');
          }}
          onOpenSettings={() => {
            soundRef.current?.playButton();
            navigate('settings');
          }}
        />
      )}

      {/* Active Gameplay HUD */}
      {screen === 'playing' && (
        <GameHUD
          hud={hud}
          toasts={toasts}
          showTouchControls={showTouchControls}
          onPause={handlePause}
          onTouchInput={handleTouchInput}
        />
      )}

      {/* Garage */}
      {screen === 'garage' && (
        <GarageModal
          progress={garageProgress}
          onSelectCar={handleSelectCar}
          onBuyCar={handleBuyCar}
          onChangeColor={handleChangeCarColor}
          onRace={handleStartRace}
          onClose={() => {
            soundRef.current?.playButton();
            revertPreviewCarIfLocked();
            navigate('menu');
          }}
        />
      )}

      {/* Track Selection */}
      {screen === 'tracks' && (
        <TrackSelectModal
          progress={progress}
          onSelectTrack={handleSelectTrack}
          onSelectDifficulty={handleSelectDifficulty}
          onRace={handleStartRace}
          onClose={() => {
            soundRef.current?.playButton();
            navigate('menu');
          }}
        />
      )}

      {/* Pause Overlay */}
      {screen === 'paused' && (
        <PauseModal
          onResume={() => {
            soundRef.current?.playButton();
            navigate('playing');
          }}
          onRestart={handleStartRace}
          onSettings={() => {
            soundRef.current?.playButton();
            navigate('settings');
          }}
          onMenu={() => {
            soundRef.current?.playButton();
            navigate('menu');
          }}
        />
      )}

      {/* Settings Modal */}
      {screen === 'settings' && (
        <SettingsModal
          settings={progress.settings}
          onUpdate={handleUpdateSettings}
          onResetProgress={handleResetProgress}
          onClose={() => {
            soundRef.current?.playButton();
            const target = prevScreenRef.current === 'paused' ? 'paused' : 'menu';
            navigate(target);
          }}
        />
      )}

      {/* Game Over Modal */}
      {screen === 'gameover' && summary && (
        <GameOverModal
          summary={summary}
          onRestart={handleStartRace}
          onGarage={() => {
            soundRef.current?.playButton();
            setPreviewCarId(progress.selectedCarId);
            navigate('garage');
          }}
          onMenu={() => {
            soundRef.current?.playButton();
            navigate('menu');
          }}
        />
      )}
    </div>
  );
}
