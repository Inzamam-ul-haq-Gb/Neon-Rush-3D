import { Car, Coins, MapPin, Play, Settings, Trophy, Zap } from 'lucide-react';
import {
  DifficultySpec,
  SavedProgress,
  TrackSpec,
  getCarById,
} from '../game/types';

interface MainMenuProps {
  progress: SavedProgress;
  track: TrackSpec;
  difficulty: DifficultySpec;
  onPlay: () => void;
  onOpenGarage: () => void;
  onOpenTracks: () => void;
  onOpenSettings: () => void;
}

export function MainMenu({
  progress,
  track,
  difficulty,
  onPlay,
  onOpenGarage,
  onOpenTracks,
  onOpenSettings,
}: MainMenuProps) {
  const car = getCarById(progress.selectedCarId);

  return (
    <div className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between overflow-y-auto p-4 sm:p-7">
      {/* Subtle top-left / bottom gradient scrim so typography pops without hiding the 3D car */}
      <div
        className="pointer-events-none fixed inset-0 -z-10"
        style={{
          background:
            'linear-gradient(90deg, rgba(16,21,46,0.82) 0%, rgba(16,21,46,0.34) 44%, rgba(16,21,46,0.08) 100%)',
        }}
      />

      {/* Top row: Brand logo left + Coins & Settings right */}
      <div className="flex items-start justify-between gap-4">
        <div className="pointer-events-auto">
          <div className="flex items-center gap-2 text-xs font-semibold tracking-wider text-[#00E5FF]">
            <span>{track.name}</span>
            <span className="text-white/40">/</span>
            <span className="text-[#FFE44D]">{difficulty.name}</span>
          </div>
          <h1 className="font-display mt-1 text-4xl font-extrabold italic leading-none tracking-tight sm:text-6xl">
            <span className="bg-gradient-to-r from-[#00E5FF] via-white to-[#FF3D9A] bg-clip-text text-transparent">
              NEON RUSH
            </span>{' '}
            <span className="inline-block rounded-lg bg-gradient-to-br from-[#FF3D9A] to-[#FF8A00] px-2.5 py-0.5 text-2xl not-italic text-white sm:text-3xl">
              3D
            </span>
          </h1>
        </div>

        <div className="pointer-events-auto flex items-center gap-2.5">
          <div className="flex items-center gap-2 rounded-xl border border-[#FFE44D]/35 bg-[#10152E]/88 px-3.5 py-2">
            <Coins className="h-4 w-4 text-[#FFE44D]" />
            <span className="font-display tabular-nums text-base font-bold text-white">
              {progress.totalCoins.toLocaleString()}
            </span>
          </div>
          <button
            type="button"
            onClick={onOpenSettings}
            aria-label="Settings"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/20 bg-[#10152E]/88 text-white transition-transform hover:scale-105 hover:border-[#00E5FF] active:scale-95"
          >
            <Settings className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Left-aligned main action stack keeping the center 3D sports car completely visible */}
      <div className="flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-end">
        <div className="pointer-events-auto flex w-full max-w-xs flex-col gap-3">
          {/* Primary Play Now CTA */}
          <button
            type="button"
            onClick={onPlay}
            className="btn-glow-pink font-display group flex w-full items-center justify-center gap-3 rounded-2xl bg-gradient-to-r from-[#FF3D9A] via-[#8B5CF6] to-[#00E5FF] px-6 py-4 text-xl font-extrabold tracking-wide text-white transition-transform hover:scale-[1.03] active:scale-[0.98]"
          >
            <Play className="h-6 w-6 fill-current transition-transform group-hover:translate-x-0.5" />
            <span>PLAY NOW</span>
          </button>

          {/* Secondary menu buttons */}
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onOpenGarage}
              className="flex items-center justify-center gap-2 rounded-xl border border-[#00E5FF]/40 bg-[#10152E]/88 px-4 py-3 text-sm font-bold text-white transition-all hover:border-[#00E5FF] hover:bg-[#19224D] active:scale-95"
            >
              <Car className="h-4 w-4 text-[#00E5FF]" />
              <span>Garage</span>
            </button>
            <button
              type="button"
              onClick={onOpenTracks}
              className="flex items-center justify-center gap-2 rounded-xl border border-[#FF8A00]/40 bg-[#10152E]/88 px-4 py-3 text-sm font-bold text-white transition-all hover:border-[#FF8A00] hover:bg-[#2A1D3D] active:scale-95"
            >
              <MapPin className="h-4 w-4 text-[#FF8A00]" />
              <span>Tracks</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenSettings}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-[#10152E]/82 px-4 py-2.5 text-sm font-semibold text-white/90 transition-all hover:border-white/35 hover:text-white active:scale-95"
          >
            <Settings className="h-4 w-4 text-[#8B5CF6]" />
            <span>Settings</span>
          </button>

          {/* Compact player stats bar */}
          <div className="mt-1 grid grid-cols-3 gap-2 rounded-2xl border border-white/15 bg-[#10152E]/88 p-3">
            <div>
              <div className="flex items-center gap-1 text-[11px] font-medium text-white/60">
                <Trophy className="h-3 w-3 text-[#FFE44D]" />
                <span>Best</span>
              </div>
              <div className="font-display tabular-nums text-base font-bold text-white">
                {progress.bestScore.toLocaleString()}
              </div>
            </div>
            <div>
              <div className="flex items-center gap-1 text-[11px] font-medium text-white/60">
                <Zap className="h-3 w-3 text-[#00E5FF]" />
                <span>Distance</span>
              </div>
              <div className="font-display tabular-nums text-base font-bold text-white">
                {(progress.bestDistance / 1000).toFixed(1)}km
              </div>
            </div>
            <div>
              <div className="text-[11px] font-medium text-white/60">Races</div>
              <div className="font-display tabular-nums text-base font-bold text-[#FF3D9A]">
                {progress.totalRaces}
              </div>
            </div>
          </div>
        </div>

        {/* Bottom-right active car caption */}
        <div className="hidden rounded-xl border border-white/15 bg-[#10152E]/80 px-4 py-2.5 text-right sm:block">
          <div className="text-xs font-medium text-white/65">Selected ride · Drag car to rotate</div>
          <div className="font-display text-lg font-bold text-white">{car.name}</div>
        </div>
      </div>
    </div>
  );
}
