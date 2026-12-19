import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  ChevronUp,
  Coins,
  Flame,
  Pause,
  Shield,
} from 'lucide-react';
import { GameEventToast, HudSnapshot } from '../game/types';
import { InputState } from '../game/engine';

interface GameHUDProps {
  hud: HudSnapshot;
  toasts: GameEventToast[];
  showTouchControls: boolean;
  onPause: () => void;
  onTouchInput: (partial: Partial<InputState>) => void;
}

export function GameHUD({
  hud,
  toasts,
  showTouchControls,
  onPause,
  onTouchInput,
}: GameHUDProps) {
  const speedRatio = Math.min(1, hud.speedKmh / Math.max(240, hud.maxSpeedKmh));
  const radius = 44;
  const arcLength = Math.PI * radius * 1.45;
  const dashOffset = arcLength * (1 - speedRatio);

  const bindPress = (key: keyof InputState) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
      onTouchInput({ [key]: true });
    },
    onPointerUp: (e: React.PointerEvent) => {
      e.preventDefault();
      onTouchInput({ [key]: false });
    },
    onPointerCancel: () => onTouchInput({ [key]: false }),
    onPointerLeave: () => onTouchInput({ [key]: false }),
  });

  return (
    <div className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between p-3 sm:p-5">
      {/* Top Racing Bar */}
      <div className="flex items-start justify-between gap-2">
        {/* Left: Score, Level, Distance */}
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <div className="rounded-xl border border-[#00E5FF]/40 bg-[#10152E]/88 px-3.5 py-2">
            <div className="text-[10px] font-semibold tracking-wider text-[#00E5FF]">SCORE</div>
            <div className="font-display tabular-nums text-xl font-extrabold leading-tight text-white sm:text-2xl">
              {hud.score.toLocaleString()}
            </div>
          </div>

          <div className="rounded-xl border border-[#8B5CF6]/45 bg-[#10152E]/88 px-3 py-2">
            <div className="text-[10px] font-semibold tracking-wider text-[#C4B5FD]">LEVEL</div>
            <div className="font-display tabular-nums text-xl font-extrabold leading-tight text-white">
              {hud.level}
            </div>
          </div>

          <div className="hidden rounded-xl border border-white/15 bg-[#10152E]/88 px-3 py-2 sm:block">
            <div className="text-[10px] font-semibold tracking-wider text-white/60">DISTANCE</div>
            <div className="font-display tabular-nums text-xl font-extrabold leading-tight text-white">
              {hud.distanceMeters >= 1000
                ? `${(hud.distanceMeters / 1000).toFixed(2)} km`
                : `${hud.distanceMeters} m`}
            </div>
          </div>

          {hud.combo > 1 && (
            <div className="rounded-xl border border-[#FF3D9A]/60 bg-gradient-to-r from-[#FF3D9A] to-[#FF8A00] px-3 py-1.5 font-display text-sm font-extrabold text-white">
              {hud.combo}x COMBO
            </div>
          )}

          {hud.shieldActive && (
            <div className="flex items-center gap-1.5 rounded-xl border border-[#00E5FF]/60 bg-[#00E5FF]/20 px-2.5 py-1.5 text-xs font-bold text-[#00E5FF]">
              <Shield className="h-3.5 w-3.5" />
              <span>SHIELD</span>
            </div>
          )}
        </div>

        {/* Right: Coins + Pause Button */}
        <div className="pointer-events-auto flex items-center gap-2">
          <div className="flex items-center gap-1.5 rounded-xl border border-[#FFE44D]/40 bg-[#10152E]/88 px-3 py-2">
            <Coins className="h-4 w-4 text-[#FFE44D]" />
            <span className="font-display tabular-nums text-lg font-extrabold text-[#FFE44D]">
              {hud.coinsRun}
            </span>
          </div>

          <button
            type="button"
            onClick={onPause}
            aria-label="Pause race"
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/25 bg-[#10152E]/90 text-white transition-transform hover:scale-105 hover:border-[#00E5FF] active:scale-95"
          >
            <Pause className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Mobile compact distance strip */}
      <div className="mt-1 flex justify-start sm:hidden">
        <div className="rounded-lg bg-[#10152E]/80 px-2.5 py-1 font-display tabular-nums text-xs font-bold text-white/90">
          {hud.distanceMeters >= 1000
            ? `${(hud.distanceMeters / 1000).toFixed(2)} km`
            : `${hud.distanceMeters} m`}
        </div>
      </div>

      {/* Center Countdown */}
      {hud.countdown > 0 && (
        <div className="pointer-events-none fixed inset-0 flex items-center justify-center">
          <div
            key={hud.countdown}
            className="animate-pop-in font-display text-8xl font-extrabold italic text-white"
            style={{ textShadow: '0 0 36px rgba(0,229,255,0.85), 0 8px 0 rgba(16,21,46,0.75)' }}
          >
            {hud.countdown}
          </div>
        </div>
      )}

      {/* Floating event toasts (Near Miss, Level Up, GO!) */}
      <div className="pointer-events-none fixed left-1/2 top-24 z-20 -translate-x-1/2">
        {toasts.map((t) => (
          <div
            key={t.id}
            className="animate-toast-pop font-display whitespace-nowrap rounded-xl border border-white/25 bg-[#10152E]/92 px-4 py-1.5 text-lg font-extrabold italic tracking-wide sm:text-2xl"
            style={{ color: t.color }}
          >
            {t.label}
          </div>
        ))}
      </div>

      {/* Bottom Dashboard + Touch Controls */}
      <div className="flex flex-col gap-3">
        {/* Desktop/Tablet Corner Dashboard: Nitro Meter + Radial Speedometer */}
        <div className="flex items-end justify-between gap-4">
          {/* Nitro Meter */}
          <div className="w-44 rounded-2xl border border-white/15 bg-[#10152E]/88 p-3 sm:w-56">
            <div className="mb-1.5 flex items-center justify-between text-xs font-bold">
              <span className="flex items-center gap-1.5 text-[#00E5FF]">
                <Flame className="h-4 w-4 text-[#FF3D9A]" />
                <span>NITRO</span>
              </span>
              <span className="font-display tabular-nums text-white">{hud.nitro}%</span>
            </div>
            <div className="h-3.5 w-full overflow-hidden rounded-full bg-white/15 p-0.5">
              <div
                className="h-full rounded-full transition-all duration-75"
                style={{
                  width: `${hud.nitro}%`,
                  background: hud.nitroActive
                    ? 'linear-gradient(90deg, #FFE44D, #FF3D9A, #00E5FF)'
                    : 'linear-gradient(90deg, #8B5CF6, #00E5FF)',
                }}
              />
            </div>
            {!showTouchControls && (
              <div className="mt-1.5 text-[11px] font-medium text-white/60">
                Hold <span className="font-bold text-white">SPACE</span> to boost ·{' '}
                <span className="font-bold text-white">WASD</span> / Arrows
              </div>
            )}
          </div>

          {/* Radial SVG Speedometer */}
          <div className="relative flex h-[108px] w-[124px] items-center justify-center rounded-2xl border border-white/15 bg-[#10152E]/88 sm:h-[122px] sm:w-[140px]">
            <svg viewBox="0 0 120 100" className="h-full w-full">
              <defs>
                <linearGradient id="speedGrad" x1="0%" y1="100%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#00E5FF" />
                  <stop offset="55%" stopColor="#8B5CF6" />
                  <stop offset="100%" stopColor="#FF3D9A" />
                </linearGradient>
              </defs>
              <circle
                cx="60"
                cy="58"
                r={radius}
                fill="none"
                stroke="rgba(255,255,255,0.14)"
                strokeWidth="9"
                strokeLinecap="round"
                strokeDasharray={`${arcLength} 400`}
                transform="rotate(140 60 58)"
              />
              <circle
                cx="60"
                cy="58"
                r={radius}
                fill="none"
                stroke={hud.nitroActive ? '#FFE44D' : 'url(#speedGrad)'}
                strokeWidth="9"
                strokeLinecap="round"
                strokeDasharray={`${arcLength} 400`}
                strokeDashoffset={dashOffset}
                transform="rotate(140 60 58)"
                style={{ transition: 'stroke-dashoffset 80ms linear' }}
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center pt-3">
              <div
                className={`font-display tabular-nums text-2xl font-extrabold leading-none sm:text-3xl ${
                  hud.nitroActive ? 'text-[#FFE44D]' : 'text-white'
                }`}
              >
                {hud.speedKmh}
              </div>
              <div className="mt-0.5 text-[10px] font-bold tracking-widest text-[#00E5FF]">KM/H</div>
            </div>
          </div>
        </div>

        {/* Large, comfortable Mobile Touch Controls */}
        {showTouchControls && (
          <div className="pointer-events-auto flex items-end justify-between gap-2 pb-1">
            {/* Left & Right Steering */}
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                aria-label="Steer left"
                {...bindPress('left')}
                className="flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-[#00E5FF]/60 bg-[#10152E]/88 text-white active:scale-95 active:bg-[#00E5FF]/40 sm:h-18 sm:w-18"
              >
                <ArrowLeft className="h-8 w-8" />
              </button>
              <button
                type="button"
                aria-label="Steer right"
                {...bindPress('right')}
                className="flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-[#00E5FF]/60 bg-[#10152E]/88 text-white active:scale-95 active:bg-[#00E5FF]/40 sm:h-18 sm:w-18"
              >
                <ArrowRight className="h-8 w-8" />
              </button>
            </div>

            {/* Nitro, Brake, Gas */}
            <div className="flex items-end gap-2">
              <button
                type="button"
                aria-label="Nitro boost"
                {...bindPress('nitro')}
                className="flex h-16 w-16 flex-col items-center justify-center rounded-2xl border-2 border-[#FFE44D]/70 bg-gradient-to-br from-[#FF3D9A]/90 to-[#FF8A00]/90 text-white active:scale-95 sm:h-18 sm:w-18"
              >
                <Flame className="h-6 w-6" />
                <span className="font-display text-[10px] font-extrabold">NITRO</span>
              </button>
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  aria-label="Accelerate"
                  {...bindPress('up')}
                  className="flex h-14 w-16 items-center justify-center rounded-xl border-2 border-[#27E8A7]/70 bg-[#10152E]/88 text-[#27E8A7] active:scale-95 active:bg-[#27E8A7]/30"
                >
                  <ChevronUp className="h-7 w-7" />
                </button>
                <button
                  type="button"
                  aria-label="Brake"
                  {...bindPress('down')}
                  className="flex h-12 w-16 items-center justify-center rounded-xl border-2 border-[#FF3D9A]/65 bg-[#10152E]/88 text-[#FF3D9A] active:scale-95 active:bg-[#FF3D9A]/30"
                >
                  <ChevronDown className="h-6 w-6" />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
