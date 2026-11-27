import { Maximize2, Sliders, Users, Volume2, VolumeX, X, Compass } from 'lucide-react';
import { useState } from 'react';
import {
  DIFFICULTY_CONFIGS,
  type Difficulty,
  type EnemyPreset,
  type GameSettings,
} from '../game/types';
import { PWAInstallButton } from './PWAInstallButton';

interface MenuModalProps {
  open: boolean;
  inActiveMatch: boolean;
  settings: GameSettings;
  muted: boolean;
  isFullscreen: boolean;
  onUpdateSettings: (next: GameSettings) => void;
  onToggleMute: () => void;
  onToggleLandscapeFullscreen: () => void;
  onClose: () => void;
  onStartOrRestart?: () => void;
}

type MenuTab = 'mode' | 'audio' | 'controls' | 'guide';

const DIFFICULTIES: Difficulty[] = ['practice', 'normal', 'nightmare'];
const ENEMY_PRESETS: { id: EnemyPreset; label: string; detail: string }[] = [
  { id: 'both', label: 'Granny & Grandpa', detail: 'Granny hears footsteps; Grandpa watches hallways closely.' },
  { id: 'granny', label: 'Granny Only', detail: 'Classic stealth chase — Granny hunts every noise.' },
  { id: 'grandpa', label: 'Grandpa Only', detail: 'Hard of hearing, keen eyesight, guards corridors with his cane.' },
];

export function MenuModal({
  open,
  inActiveMatch,
  settings,
  muted,
  isFullscreen,
  onUpdateSettings,
  onToggleMute,
  onToggleLandscapeFullscreen,
  onClose,
  onStartOrRestart,
}: MenuModalProps) {
  const [tab, setTab] = useState<MenuTab>('mode');

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="game-menu-heading"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-[#070508]/88"
    >
      <div className="w-full max-w-2xl max-h-[92vh] flex flex-col rounded-xl bg-[#130f15] border border-[#3a2d31] shadow-[0_24px_70px_rgba(0,0,0,0.9)] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#2a2126]">
          <div>
            <h2
              id="game-menu-heading"
              className="font-display text-xl sm:text-2xl font-bold text-[#f0e8dc]"
            >
              Manor Menu
            </h2>
            <p className="text-[11px] text-[#9e9488]">
              Configure Granny &amp; Grandpa, sound effects, landscape controls &amp; mobile install
            </p>
          </div>
          <button
            type="button"
            aria-label="Close menu"
            onClick={onClose}
            className="w-9 h-9 rounded-lg bg-[#1d1720] hover:bg-[#2b2230] border border-[#382d33] flex items-center justify-center text-[#d8cfc2] cursor-pointer transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="px-5 pt-3 flex items-center gap-1.5 border-b border-[#251d22] overflow-x-auto">
          <TabButton
            active={tab === 'mode'}
            onClick={() => setTab('mode')}
            icon={<Users className="w-3.5 h-3.5" />}
            label="Mode & Enemies"
          />
          <TabButton
            active={tab === 'audio'}
            onClick={() => setTab('audio')}
            icon={<Volume2 className="w-3.5 h-3.5" />}
            label="Sound Effects"
          />
          <TabButton
            active={tab === 'controls'}
            onClick={() => setTab('controls')}
            icon={<Sliders className="w-3.5 h-3.5" />}
            label="Landscape & Controls"
          />
          <TabButton
            active={tab === 'guide'}
            onClick={() => setTab('guide')}
            icon={<Compass className="w-3.5 h-3.5" />}
            label="Guide & App"
          />
        </div>

        {/* Scrollable Tab Body */}
        <div className="p-5 overflow-y-auto space-y-5 flex-1">
          {tab === 'mode' && (
            <div className="space-y-4">
              <div>
                <div className="text-xs font-semibold text-[#d7cbbd] mb-2">
                  Hunters in the Manor
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  {ENEMY_PRESETS.map((preset) => {
                    const active = settings.enemyPreset === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() =>
                          onUpdateSettings({ ...settings, enemyPreset: preset.id })
                        }
                        className={`text-left p-3 rounded-lg border transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#3b1819] border-[#b8443b] text-[#f7efe6]'
                            : 'bg-[#19141c] border-[#2e252a] text-[#bfb5a8] hover:bg-[#211b25]'
                        }`}
                      >
                        <div className="text-xs font-bold">{preset.label}</div>
                        <div className="mt-1 text-[11px] text-[#a99e91] leading-snug">
                          {preset.detail}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="text-xs font-semibold text-[#d7cbbd] mb-2">
                  Difficulty
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {DIFFICULTIES.map((d) => {
                    const active = settings.difficulty === d;
                    return (
                      <button
                        key={d}
                        type="button"
                        onClick={() =>
                          onUpdateSettings({ ...settings, difficulty: d })
                        }
                        className={`p-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#8c2720] border-[#cf5248] text-[#f7f1e8]'
                            : 'bg-[#19141c] border-[#2e252a] text-[#b4a99c] hover:bg-[#211b25]'
                        }`}
                      >
                        <div className="text-xs font-semibold">
                          {DIFFICULTY_CONFIGS[d].label}
                        </div>
                      </button>
                    );
                  })}
                </div>
                <p className="mt-2 text-[11px] text-[#9e9488]">
                  {DIFFICULTY_CONFIGS[settings.difficulty].description}
                </p>
                {inActiveMatch && (
                  <p className="mt-1 text-[11px] text-[#d9a441]">
                    Difficulty &amp; enemy changes apply when you start or restart a run.
                  </p>
                )}
              </div>
            </div>
          )}

          {tab === 'audio' && (
            <div className="space-y-4">
              <div className="p-3.5 rounded-lg bg-[#19141c] border border-[#2e252a] space-y-3">
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <div className="text-xs font-semibold text-[#f0e8dc]">Master Volume</div>
                    <div className="text-[11px] text-[#9e9488]">
                      Controls ambient drone, heartbeat, footsteps &amp; chimes
                    </div>
                  </div>
                  <span className="text-xs font-mono-nums text-[#e0b25c]">
                    {muted ? 'Muted' : `${Math.round(settings.volume * 100)}%`}
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(settings.volume * 100)}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      volume: Number(e.target.value) / 100,
                    })
                  }
                  className="w-full accent-[#b5332b] cursor-pointer"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({ ...settings, sfxEnabled: !settings.sfxEnabled })
                  }
                  className="flex items-center justify-between p-3.5 rounded-lg bg-[#19141c] hover:bg-[#211b25] border border-[#2e252a] cursor-pointer transition-colors"
                >
                  <div className="text-left">
                    <div className="text-xs font-semibold text-[#f0e8dc]">
                      Horror Sound Effects
                    </div>
                    <div className="text-[11px] text-[#9e9488]">
                      Cane taps, alerts, clock chimes, pepper stun
                    </div>
                  </div>
                  <span
                    className={`px-2.5 py-1 rounded text-[11px] font-bold ${
                      settings.sfxEnabled
                        ? 'bg-[#213322] text-[#88c78d]'
                        : 'bg-[#2e1c1c] text-[#d97770]'
                    }`}
                  >
                    {settings.sfxEnabled ? 'On' : 'Off'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={onToggleMute}
                  className="flex items-center justify-between p-3.5 rounded-lg bg-[#19141c] hover:bg-[#211b25] border border-[#2e252a] cursor-pointer transition-colors"
                >
                  <div className="text-left">
                    <div className="text-xs font-semibold text-[#f0e8dc]">Quick Mute</div>
                    <div className="text-[11px] text-[#9e9488]">Keyboard shortcut: [M]</div>
                  </div>
                  {muted ? (
                    <VolumeX className="w-4 h-4 text-[#d97770]" />
                  ) : (
                    <Volume2 className="w-4 h-4 text-[#88c78d]" />
                  )}
                </button>
              </div>
            </div>
          )}

          {tab === 'controls' && (
            <div className="space-y-4">
              <div className="p-3.5 rounded-lg bg-[#19141c] border border-[#2e252a] space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#f0e8dc]">
                    Look Sensitivity
                  </span>
                  <span className="text-xs font-mono-nums text-[#e0b25c]">
                    {settings.lookSensitivity.toFixed(1)}x
                  </span>
                </div>
                <input
                  type="range"
                  min={5}
                  max={20}
                  value={Math.round(settings.lookSensitivity * 10)}
                  onChange={(e) =>
                    onUpdateSettings({
                      ...settings,
                      lookSensitivity: Number(e.target.value) / 10,
                    })
                  }
                  className="w-full accent-[#b5332b] cursor-pointer"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3.5 rounded-lg bg-[#19141c] border border-[#2e252a]">
                  <div className="text-xs font-semibold text-[#f0e8dc] mb-2">
                    On-Screen Touch Controls
                  </div>
                  <div className="flex items-center gap-1.5">
                    {(['auto', 'on', 'off'] as const).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() =>
                          onUpdateSettings({ ...settings, touchControls: mode })
                        }
                        className={`flex-1 py-1.5 rounded text-xs font-semibold capitalize cursor-pointer border transition-colors ${
                          settings.touchControls === mode
                            ? 'bg-[#8c2720] border-[#cf5248] text-[#f7f1e8]'
                            : 'bg-[#120e14] border-[#2d2429] text-[#b3a89c]'
                        }`}
                      >
                        {mode}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="p-3.5 rounded-lg bg-[#19141c] border border-[#2e252a] flex flex-col justify-between">
                  <div className="text-xs font-semibold text-[#f0e8dc]">
                    Landscape Fullscreen
                  </div>
                  <button
                    type="button"
                    onClick={onToggleLandscapeFullscreen}
                    className="mt-2 inline-flex items-center justify-center gap-2 px-3.5 py-2 rounded-lg bg-[#241c27] hover:bg-[#312635] border border-[#4a3942] text-xs font-semibold text-[#efe5d8] cursor-pointer transition-colors"
                  >
                    <Maximize2 className="w-3.5 h-3.5 text-[#e0b25c]" />
                    <span>
                      {isFullscreen ? 'Exit Fullscreen' : 'Enter Landscape Fullscreen'}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {tab === 'guide' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-3.5 rounded-lg bg-[#19141c] border border-[#2e252a] space-y-2 text-xs text-[#bfb5a8]">
                <div className="font-semibold text-[#f0e8dc]">How to Escape (3 Locks)</div>
                <ul className="space-y-1.5 text-[11px] leading-relaxed">
                  <li>1. Find the <strong className="text-[#e0b25c]">Rusty Hammer</strong> in the Workshop to smash exit planks.</li>
                  <li>2. Grab the <strong className="text-[#e0b25c]">Padlock Key</strong> inside the Spider Cellar.</li>
                  <li>3. Search the <strong className="text-[#e0b25c]">Library Desk</strong> for the <strong className="text-[#e0b25c]">Master Key</strong>.</li>
                  <li>4. Grab the <strong className="text-[#d9483b]">Pepper Jar</strong> in the Kitchen — throw [Q] near Granny or Grandpa to stun them for 8 seconds!</li>
                </ul>
              </div>

              <div className="p-3.5 rounded-lg bg-[#19141c] border border-[#2e252a] space-y-2.5">
                <div className="text-xs font-semibold text-[#f0e8dc]">
                  Mobile Install &amp; Offline Play
                </div>
                <p className="text-[11px] text-[#9e9488] leading-relaxed">
                  Install as a fullscreen landscape PWA on Android/iOS with all 3D models cached offline.
                </p>
                <PWAInstallButton />
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-[#2a2126] flex items-center justify-end gap-2.5 bg-[#100c12]">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-[#201922] hover:bg-[#2a212d] border border-[#382d33] text-xs font-semibold text-[#e6ddd2] cursor-pointer transition-colors"
          >
            Done
          </button>
          {onStartOrRestart && (
            <button
              type="button"
              onClick={onStartOrRestart}
              className="px-5 py-2 rounded-lg bg-[#9b2922] hover:bg-[#b5332b] text-xs font-semibold text-[#f7f1e8] cursor-pointer transition-colors"
            >
              {inActiveMatch ? 'Apply & Restart Run' : 'Start Game'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function TabButton({
  active,
  onClick,
  icon,
  label,
}: {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
        active
          ? 'border-[#b8443b] text-[#f5ede3]'
          : 'border-transparent text-[#9c9185] hover:text-[#dfd5c8]'
      }`}
    >
      {icon}
      <span>{label}</span>
    </button>
  );
}
