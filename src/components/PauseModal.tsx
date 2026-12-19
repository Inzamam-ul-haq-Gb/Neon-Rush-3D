import { Home, Play, RotateCcw, Settings } from 'lucide-react';

interface PauseModalProps {
  onResume: () => void;
  onRestart: () => void;
  onSettings: () => void;
  onMenu: () => void;
}

export function PauseModal({
  onResume,
  onRestart,
  onSettings,
  onMenu,
}: PauseModalProps) {
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#10152E]/70 p-4">
      <div className="animate-pop-in max-h-[calc(100dvh-2rem)] w-full max-w-xs overflow-y-auto rounded-2xl border border-white/20 bg-[#141B3B] p-6 text-center">
        <h2 className="font-display text-3xl font-extrabold italic text-white">PAUSED</h2>
        <p className="mt-1 text-xs font-medium text-white/60">Take a breather — the road waits.</p>

        <div className="mt-6 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="btn-glow-cyan font-display flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#00E5FF] to-[#8B5CF6] py-3.5 text-base font-extrabold text-white transition-transform hover:scale-[1.03] active:scale-[0.98]"
          >
            <Play className="h-5 w-5 fill-current" />
            <span>RESUME</span>
          </button>

          <button
            type="button"
            onClick={onRestart}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/8 py-3 text-sm font-bold text-white hover:border-[#FF8A00]"
          >
            <RotateCcw className="h-4 w-4 text-[#FF8A00]" />
            <span>Restart Race</span>
          </button>

          <button
            type="button"
            onClick={onSettings}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/8 py-3 text-sm font-bold text-white hover:border-[#8B5CF6]"
          >
            <Settings className="h-4 w-4 text-[#8B5CF6]" />
            <span>Settings</span>
          </button>

          <button
            type="button"
            onClick={onMenu}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-transparent py-2.5 text-sm font-semibold text-white/75 hover:text-white"
          >
            <Home className="h-4 w-4" />
            <span>Main Menu</span>
          </button>
        </div>
      </div>
    </div>
  );
}
