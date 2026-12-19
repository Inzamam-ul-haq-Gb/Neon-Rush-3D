import { useState } from 'react';
import {
  ArrowLeft,
  Gamepad2,
  Music,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { AudioSettings, TouchControlsMode } from '../game/types';

interface SettingsModalProps {
  settings: AudioSettings;
  onUpdate: (next: AudioSettings) => void;
  onResetProgress: () => void;
  onClose: () => void;
}

export function SettingsModal({
  settings,
  onUpdate,
  onResetProgress,
  onClose,
}: SettingsModalProps) {
  const [confirmReset, setConfirmReset] = useState(false);

  const toggle = (key: 'sfxEnabled' | 'engineEnabled' | 'musicEnabled') => {
    onUpdate({ ...settings, [key]: !settings[key] });
  };

  const setTouchMode = (mode: TouchControlsMode) => {
    onUpdate({ ...settings, touchControls: mode });
  };

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#10152E]/72 p-4">
      <div className="animate-pop-in max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto rounded-2xl border border-white/20 bg-[#141B3B] p-6">
        <div className="flex items-center justify-between border-b border-white/10 pb-4">
          <h2 className="font-display text-2xl font-extrabold italic text-white">SETTINGS</h2>
          <button
            type="button"
            onClick={onClose}
            className="flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/5 px-3 py-1.5 text-sm font-bold text-white hover:border-[#00E5FF]"
          >
            <ArrowLeft className="h-4 w-4 text-[#00E5FF]" />
            <span>Back</span>
          </button>
        </div>

        <div className="mt-5 flex flex-col gap-4">
          {/* Master Volume */}
          <div>
            <div className="mb-2 flex items-center justify-between text-sm font-semibold text-white">
              <span className="flex items-center gap-2">
                {settings.volume > 0 ? (
                  <Volume2 className="h-4 w-4 text-[#00E5FF]" />
                ) : (
                  <VolumeX className="h-4 w-4 text-[#FF3D9A]" />
                )}
                <span>Master Volume</span>
              </span>
              <span className="font-display tabular-nums text-[#00E5FF]">
                {Math.round(settings.volume * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.volume}
              onChange={(e) => onUpdate({ ...settings, volume: parseFloat(e.target.value) })}
              className="neon-slider w-full"
            />
          </div>

          {/* Toggle rows */}
          <div className="flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-4 py-3">
            <div>
              <div className="text-sm font-bold text-white">Sound Effects</div>
              <div className="text-xs text-white/60">Coins, nitro, crashes, UI clicks</div>
            </div>
            <button
              type="button"
              onClick={() => toggle('sfxEnabled')}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-extrabold transition-colors ${
                settings.sfxEnabled
                  ? 'bg-[#00E5FF] text-[#10152E]'
                  : 'bg-white/15 text-white/70'
              }`}
            >
              {settings.sfxEnabled ? 'ON' : 'OFF'}
            </button>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-4 py-3">
            <div>
              <div className="text-sm font-bold text-white">Engine Audio</div>
              <div className="text-xs text-white/60">Dynamic RPM exhaust synthesis</div>
            </div>
            <button
              type="button"
              onClick={() => toggle('engineEnabled')}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-extrabold transition-colors ${
                settings.engineEnabled
                  ? 'bg-[#8B5CF6] text-white'
                  : 'bg-white/15 text-white/70'
              }`}
            >
              {settings.engineEnabled ? 'ON' : 'OFF'}
            </button>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-4 py-3">
            <div className="flex items-center gap-2.5">
              <Music className="h-4 w-4 text-[#FF3D9A]" />
              <div>
                <div className="text-sm font-bold text-white">Synthwave Music</div>
                <div className="text-xs text-white/60">Procedural background beat</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => toggle('musicEnabled')}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-extrabold transition-colors ${
                settings.musicEnabled
                  ? 'bg-[#FF3D9A] text-white'
                  : 'bg-white/15 text-white/70'
              }`}
            >
              {settings.musicEnabled ? 'ON' : 'OFF'}
            </button>
          </div>

          {/* Touch Controls Mode */}
          <div className="rounded-xl border border-white/10 bg-white/5 p-3.5">
            <div className="mb-2 flex items-center gap-2 text-sm font-bold text-white">
              <Gamepad2 className="h-4 w-4 text-[#FFE44D]" />
              <span>On-Screen Touch Controls</span>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {(['auto', 'always', 'off'] as TouchControlsMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setTouchMode(mode)}
                  className={`rounded-lg border px-2 py-1.5 text-xs font-bold capitalize transition-colors ${
                    settings.touchControls === mode
                      ? 'border-[#00E5FF] bg-[#00E5FF]/20 text-[#00E5FF]'
                      : 'border-white/15 bg-transparent text-white/70 hover:text-white'
                  }`}
                >
                  {mode === 'always' ? 'Always' : mode === 'auto' ? 'Auto' : 'Off'}
                </button>
              ))}
            </div>
          </div>

          {/* Keyboard Controls Reference */}
          <div className="rounded-xl border border-white/10 bg-[#10152E]/60 px-4 py-3 text-xs text-white/75">
            <div className="mb-1 font-bold text-white">Keyboard Controls</div>
            <div className="flex flex-wrap gap-x-4 gap-y-1">
              <span>Steer: Arrows / A, D</span>
              <span>Gas/Brake: W, S</span>
              <span>Nitro: Space</span>
              <span>Pause: P / Esc</span>
            </div>
          </div>

          {/* Reset Progress */}
          <div className="border-t border-white/10 pt-3">
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="flex w-full items-center justify-center gap-2 rounded-xl border border-[#FF3D9A]/35 bg-[#FF3D9A]/10 py-2.5 text-xs font-bold text-[#FF3D9A] hover:bg-[#FF3D9A]/20"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset Saved Progress</span>
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onResetProgress();
                    setConfirmReset(false);
                  }}
                  className="flex-1 rounded-xl bg-[#FF3D9A] py-2.5 text-xs font-extrabold text-white"
                >
                  Confirm Reset
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="flex-1 rounded-xl border border-white/20 py-2.5 text-xs font-bold text-white"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
