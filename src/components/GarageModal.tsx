import { ArrowLeft, Check, Coins, Lock, Play } from 'lucide-react';
import {
  CAR_LIVERY_SWATCHES,
  CARS,
  CarSpec,
  SavedProgress,
} from '../game/types';

interface GarageModalProps {
  progress: SavedProgress;
  onSelectCar: (car: CarSpec) => void;
  onBuyCar: (car: CarSpec) => void;
  onChangeColor: (carId: string, hex: string) => void;
  onRace: () => void;
  onClose: () => void;
}

function StatBar({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div className="flex items-center gap-3">
      <div className="w-20 text-xs font-semibold text-white/75">{label}</div>
      <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-white/12">
        <div
          className="h-full rounded-full transition-all duration-300"
          style={{ width: `${value}%`, backgroundColor: color }}
        />
      </div>
      <div className="font-display tabular-nums w-8 text-right text-xs font-bold text-white">
        {value}
      </div>
    </div>
  );
}

export function GarageModal({
  progress,
  onSelectCar,
  onBuyCar,
  onChangeColor,
  onRace,
  onClose,
}: GarageModalProps) {
  const activeCar = CARS.find((c) => c.id === progress.selectedCarId) ?? CARS[0];
  const isUnlocked = progress.unlockedCarIds.includes(activeCar.id);
  const currentColor = progress.carColorOverrides[activeCar.id] ?? activeCar.primaryColor;
  const canAfford = progress.totalCoins >= activeCar.unlockCost;

  return (
    <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between p-4 sm:p-6">
      {/* Top Bar */}
      <div className="flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={onClose}
          className="pointer-events-auto flex items-center gap-2 rounded-xl border border-white/20 bg-[#10152E]/90 px-4 py-2.5 text-sm font-bold text-white transition-transform hover:scale-105 hover:border-[#00E5FF] active:scale-95"
        >
          <ArrowLeft className="h-4 w-4 text-[#00E5FF]" />
          <span>Back</span>
        </button>

        <div className="font-display text-xl font-extrabold italic tracking-wide text-white sm:text-2xl">
          GARAGE
        </div>

        <div className="flex items-center gap-2 rounded-xl border border-[#FFE44D]/40 bg-[#10152E]/90 px-3.5 py-2">
          <Coins className="h-4 w-4 text-[#FFE44D]" />
          <span className="font-display tabular-nums text-base font-bold text-[#FFE44D]">
            {progress.totalCoins.toLocaleString()}
          </span>
        </div>
      </div>

      {/* Bottom Dock keeping the center 3D car unobstructed */}
      <div className="pointer-events-auto mx-auto max-h-[calc(100dvh-6rem)] w-full max-w-5xl overflow-y-auto rounded-2xl border border-white/15 bg-[#10152E]/92 p-4 sm:p-5">
        <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr_auto] lg:items-center">
          {/* Car Selector Cards */}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {CARS.map((car) => {
              const selected = car.id === activeCar.id;
              const unlocked = progress.unlockedCarIds.includes(car.id);
              const swatch = progress.carColorOverrides[car.id] ?? car.primaryColor;
              return (
                <button
                  key={car.id}
                  type="button"
                  onClick={() => onSelectCar(car)}
                  className={`relative flex flex-col items-start rounded-xl border p-3 text-left transition-all ${
                    selected
                      ? 'border-[#00E5FF] bg-[#1D285C]'
                      : 'border-white/12 bg-white/5 hover:border-white/30'
                  }`}
                >
                  <div className="flex w-full items-center justify-between">
                    <span
                      className="h-4 w-4 rounded-full border border-white/60"
                      style={{ backgroundColor: swatch }}
                    />
                    {unlocked ? (
                      selected ? (
                        <Check className="h-4 w-4 text-[#00E5FF]" />
                      ) : null
                    ) : (
                      <Lock className="h-3.5 w-3.5 text-[#FFE44D]" />
                    )}
                  </div>
                  <div className="font-display mt-2 text-sm font-bold text-white">{car.name}</div>
                  <div className="text-[11px] font-medium text-white/60">
                    {unlocked ? 'Owned' : `${car.unlockCost} coins`}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Selected Car Stats & Paint Swatches */}
          <div className="flex flex-col gap-2">
            <div className="flex items-baseline justify-between">
              <div className="font-display text-lg font-extrabold text-white">{activeCar.name}</div>
              <div className="text-[11px] text-white/60">Drag car to inspect</div>
            </div>
            <StatBar label="Top Speed" value={activeCar.topSpeedStat} color="#00E5FF" />
            <StatBar label="Accel" value={activeCar.accelStat} color="#FF8A00" />
            <StatBar label="Handling" value={activeCar.handlingStat} color="#27E8A7" />
            <StatBar label="Nitro" value={activeCar.nitroStat} color="#FF3D9A" />

            {/* Paint Color Picker */}
            <div className="mt-1 flex flex-wrap items-center gap-1.5">
              <span className="mr-1 text-[11px] font-semibold text-white/60">Paint:</span>
              {CAR_LIVERY_SWATCHES.map((s) => (
                <button
                  key={s.hex}
                  type="button"
                  title={s.name}
                  aria-label={`Paint car ${s.name}`}
                  onClick={() => onChangeColor(activeCar.id, s.hex)}
                  className={`h-6 w-6 rounded-full border-2 transition-transform hover:scale-110 ${
                    currentColor.toLowerCase() === s.hex.toLowerCase()
                      ? 'scale-110 border-white'
                      : 'border-white/25'
                  }`}
                  style={{ backgroundColor: s.hex }}
                />
              ))}
            </div>
          </div>

          {/* Action button */}
          <div className="flex flex-col gap-2 lg:w-44">
            {isUnlocked ? (
              <button
                type="button"
                onClick={onRace}
                className="btn-glow-cyan font-display flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#00E5FF] to-[#8B5CF6] px-5 py-3.5 text-base font-extrabold text-white transition-transform hover:scale-[1.03] active:scale-[0.98]"
              >
                <Play className="h-5 w-5 fill-current" />
                <span>RACE NOW</span>
              </button>
            ) : (
              <button
                type="button"
                disabled={!canAfford}
                onClick={() => onBuyCar(activeCar)}
                className={`font-display flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3.5 text-sm font-extrabold text-white transition-transform ${
                  canAfford
                    ? 'btn-glow-orange bg-gradient-to-r from-[#FF8A00] to-[#FFE44D] text-[#10152E] hover:scale-[1.03]'
                    : 'cursor-not-allowed bg-white/15 text-white/50'
                }`}
              >
                <Coins className="h-4 w-4" />
                <span>UNLOCK ({activeCar.unlockCost})</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
