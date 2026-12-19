import { Car, Coins, Home, RotateCcw, Trophy } from 'lucide-react';
import { RaceSummary, getTrackById } from '../game/types';

interface GameOverModalProps {
  summary: RaceSummary;
  onRestart: () => void;
  onGarage: () => void;
  onMenu: () => void;
}

export function GameOverModal({
  summary,
  onRestart,
  onGarage,
  onMenu,
}: GameOverModalProps) {
  const track = getTrackById(summary.trackId);

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#10152E]/78 p-4">
      <div className="animate-pop-in max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto rounded-2xl border border-white/20 bg-[#141B3B] p-6">
        <div className="text-center">
          {summary.isNewBest && (
            <div className="mb-2 inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#FFE44D] to-[#FF8A00] px-3 py-1 text-xs font-extrabold text-[#10152E]">
              <Trophy className="h-3.5 w-3.5" />
              <span>NEW BEST SCORE</span>
            </div>
          )}
          <h2 className="font-display text-4xl font-extrabold italic text-white">
            RACE <span className="text-[#FF3D9A]">OVER</span>
          </h2>
          <div className="mt-1 text-xs font-semibold text-white/60">
            {track.name} · Level {summary.levelReached}
          </div>
        </div>

        {/* Hero score */}
        <div className="mt-5 rounded-2xl border border-[#00E5FF]/35 bg-[#10152E]/85 p-4 text-center">
          <div className="text-xs font-bold tracking-wider text-[#00E5FF]">FINAL SCORE</div>
          <div className="font-display tabular-nums mt-0.5 text-4xl font-extrabold text-white">
            {summary.score.toLocaleString()}
          </div>
          <div className="mt-1 text-xs font-medium text-white/55">
            Track Best: {summary.trackBest.toLocaleString()}
          </div>
        </div>

        {/* Breakdown stats */}
        <div className="mt-3 grid grid-cols-3 gap-2 text-center">
          <div className="rounded-xl border border-white/10 bg-white/5 p-3">
            <div className="text-[11px] font-medium text-white/60">Distance</div>
            <div className="font-display tabular-nums mt-0.5 text-base font-bold text-white">
              {summary.distanceMeters >= 1000
                ? `${(summary.distanceMeters / 1000).toFixed(2)}km`
                : `${summary.distanceMeters}m`}
            </div>
          </div>
          <div className="rounded-xl border border-white/10 bg-white/5 p-3">
            <div className="text-[11px] font-medium text-white/60">Top Speed</div>
            <div className="font-display tabular-nums mt-0.5 text-base font-bold text-[#00E5FF]">
              {summary.maxSpeedKmh} km/h
            </div>
          </div>
          <div className="rounded-xl border border-[#FFE44D]/25 bg-[#FFE44D]/10 p-3">
            <div className="flex items-center justify-center gap-1 text-[11px] font-medium text-[#FFE44D]">
              <Coins className="h-3 w-3" />
              <span>Coins</span>
            </div>
            <div className="font-display tabular-nums mt-0.5 text-base font-bold text-[#FFE44D]">
              +{summary.coinsCollected}
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="mt-5 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onRestart}
            className="btn-glow-pink font-display flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#FF3D9A] via-[#8B5CF6] to-[#00E5FF] py-3.5 text-base font-extrabold text-white transition-transform hover:scale-[1.03] active:scale-[0.98]"
          >
            <RotateCcw className="h-5 w-5" />
            <span>RACE AGAIN</span>
          </button>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onGarage}
              className="flex items-center justify-center gap-2 rounded-xl border border-[#00E5FF]/40 bg-white/5 py-3 text-sm font-bold text-white hover:border-[#00E5FF]"
            >
              <Car className="h-4 w-4 text-[#00E5FF]" />
              <span>Garage</span>
            </button>
            <button
              type="button"
              onClick={onMenu}
              className="flex items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/5 py-3 text-sm font-bold text-white hover:border-white/40"
            >
              <Home className="h-4 w-4" />
              <span>Main Menu</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
