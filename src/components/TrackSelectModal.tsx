import { ArrowLeft, Check, Play, Trophy } from 'lucide-react';
import {
  DIFFICULTIES,
  DifficultyId,
  SavedProgress,
  TRACKS,
  TrackId,
} from '../game/types';

interface TrackSelectModalProps {
  progress: SavedProgress;
  onSelectTrack: (trackId: TrackId) => void;
  onSelectDifficulty: (diffId: DifficultyId) => void;
  onRace: () => void;
  onClose: () => void;
}

export function TrackSelectModal({
  progress,
  onSelectTrack,
  onSelectDifficulty,
  onRace,
  onClose,
}: TrackSelectModalProps) {
  return (
    <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between p-4 sm:p-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={onClose}
          className="pointer-events-auto flex items-center gap-2 rounded-xl border border-white/20 bg-[#10152E]/90 px-4 py-2.5 text-sm font-bold text-white transition-transform hover:scale-105 hover:border-[#00E5FF] active:scale-95"
        >
          <ArrowLeft className="h-4 w-4 text-[#00E5FF]" />
          <span>Back</span>
        </button>

        <div className="font-display text-xl font-extrabold italic tracking-wide text-white sm:text-2xl">
          SELECT TRACK
        </div>

        <div className="w-20" />
      </div>

      {/* Bottom Dock letting players admire the live track switching immediately behind the car */}
      <div className="pointer-events-auto mx-auto max-h-[calc(100dvh-6rem)] w-full max-w-5xl overflow-y-auto rounded-2xl border border-white/15 bg-[#10152E]/92 p-4 sm:p-5">
        <div className="grid gap-3 sm:grid-cols-3">
          {TRACKS.map((track) => {
            const active = progress.selectedTrackId === track.id;
            const best = progress.trackBestScores[track.id] ?? 0;
            return (
              <button
                key={track.id}
                type="button"
                onClick={() => onSelectTrack(track.id)}
                className={`group flex flex-col overflow-hidden rounded-xl border text-left transition-all ${
                  active
                    ? 'border-[#00E5FF] bg-[#1B2554]'
                    : 'border-white/15 bg-white/5 hover:border-white/35'
                }`}
              >
                <div
                  className={`h-2.5 w-full bg-gradient-to-r ${track.accentGradient}`}
                />
                <div className="flex flex-1 flex-col justify-between p-3.5">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-base font-extrabold text-white">
                        {track.name}
                      </span>
                      {active && <Check className="h-4 w-4 text-[#00E5FF]" />}
                    </div>
                    <div className="text-xs font-semibold" style={{ color: track.badgeColor }}>
                      {track.subtitle}
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-white/70">
                      {track.description}
                    </p>
                  </div>
                  <div className="mt-3 flex items-center justify-between border-t border-white/10 pt-2 text-[11px] font-semibold text-white/75">
                    <span className="flex items-center gap-1">
                      <Trophy className="h-3.5 w-3.5 text-[#FFE44D]" />
                      <span className="font-display tabular-nums">
                        {best.toLocaleString()}
                      </span>
                    </span>
                    <span className="text-[#00E5FF]">
                      {Math.round((track.speedBonus - 1) * 100) > 0
                        ? `+${Math.round((track.speedBonus - 1) * 100)}% pts`
                        : 'Base pts'}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Difficulty Selector + Race Now */}
        <div className="mt-4 flex flex-col gap-3 border-t border-white/10 pt-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <span className="mr-1 text-xs font-bold text-white/70">Difficulty:</span>
            {DIFFICULTIES.map((diff) => {
              const selected = progress.difficulty === diff.id;
              return (
                <button
                  key={diff.id}
                  type="button"
                  onClick={() => onSelectDifficulty(diff.id)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-bold transition-all ${
                    selected
                      ? 'border-white bg-white/15 text-white'
                      : 'border-white/12 bg-transparent text-white/65 hover:text-white'
                  }`}
                  style={selected ? { borderColor: diff.accentColor, color: diff.accentColor } : undefined}
                >
                  {diff.name} ({diff.scoreMultiplier}x)
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={onRace}
            className="btn-glow-pink font-display flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#FF3D9A] to-[#FF8A00] px-6 py-3 text-base font-extrabold text-white transition-transform hover:scale-[1.03] active:scale-[0.98]"
          >
            <Play className="h-5 w-5 fill-current" />
            <span>START RACE</span>
          </button>
        </div>
      </div>
    </div>
  );
}
