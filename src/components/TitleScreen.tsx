import { Maximize2, SlidersHorizontal } from 'lucide-react';
import {
  DIFFICULTY_CONFIGS,
  type Difficulty,
  type EnemyPreset,
} from '../game/types';
import { PWAInstallButton } from './PWAInstallButton';

interface TitleScreenProps {
  difficulty: Difficulty;
  enemyPreset: EnemyPreset;
  isFullscreen: boolean;
  onSelectDifficulty: (d: Difficulty) => void;
  onSelectEnemyPreset: (preset: EnemyPreset) => void;
  onOpenMenu: () => void;
  onToggleFullscreen: () => void;
  onStart: () => void;
}

const DIFFICULTIES: Difficulty[] = ['practice', 'normal', 'nightmare'];
const ENEMY_OPTIONS: { id: EnemyPreset; label: string }[] = [
  { id: 'both', label: 'Granny & Grandpa' },
  { id: 'granny', label: 'Granny' },
  { id: 'grandpa', label: 'Grandpa' },
];

export function TitleScreen({
  difficulty,
  enemyPreset,
  isFullscreen,
  onSelectDifficulty,
  onSelectEnemyPreset,
  onOpenMenu,
  onToggleFullscreen,
  onStart,
}: TitleScreenProps) {
  const cfg = DIFFICULTY_CONFIGS[difficulty];

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-4 sm:p-6 md:p-10">
      {/* Subtle left scrim for crisp text legibility over live 3D manor */}
      <div
        aria-hidden="true"
        className="fixed inset-0 pointer-events-none"
        style={{
          background:
            'linear-gradient(90deg, rgba(8,7,10,0.9) 0%, rgba(8,7,10,0.56) 48%, rgba(8,7,10,0.12) 100%)',
        }}
      />

      {/* Top-right compact landscape utility buttons */}
      <div className="relative z-10 flex items-center justify-end gap-2 pointer-events-auto">
        <PWAInstallButton compact />
        <button
          type="button"
          onClick={onToggleFullscreen}
          aria-label={isFullscreen ? 'Exit fullscreen' : 'Landscape fullscreen'}
          title={isFullscreen ? 'Exit fullscreen' : 'Landscape fullscreen'}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#141116]/90 hover:bg-[#1f1a22] border border-[#32292d] text-xs font-medium text-[#dfd5c8] cursor-pointer transition-colors whitespace-nowrap"
        >
          <Maximize2 className="w-3.5 h-3.5 text-[#e0b25c]" />
          <span className="hidden sm:inline">
            {isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
          </span>
        </button>
      </div>

      {/* Main Left Editorial Lockup (fits short mobile landscape & tall desktop) */}
      <div className="relative z-10 max-w-xl my-auto pointer-events-auto">
        <div className="flex items-center gap-2.5 mb-2 md:mb-3 text-[#c89f54]">
          <svg
            viewBox="0 0 40 40"
            className="w-7 h-7 md:w-9 md:h-9 shrink-0"
            fill="none"
            aria-hidden="true"
          >
            <circle
              cx="20"
              cy="20"
              r="18"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeOpacity="0.6"
            />
            <path
              d="M14 19V15.5C14 12.46 16.46 10 19.5 10H20.5C23.54 10 26 12.46 26 15.5V19"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <rect
              x="12"
              y="19"
              width="16"
              height="12"
              rx="2"
              fill="#191316"
              stroke="currentColor"
              strokeWidth="1.8"
            />
            <circle cx="20" cy="24.5" r="1.8" fill="#c94032" />
            <path
              d="M20 26.2V28.8"
              stroke="#c94032"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
          </svg>
          <span className="text-[11px] md:text-xs tracking-[0.2em] uppercase text-[#c89f54] font-medium">
            Five Nights · Granny &amp; Grandpa
          </span>
        </div>

        <h1 className="font-display text-3xl sm:text-4xl md:text-6xl font-bold tracking-tight text-[#f0e8dc] leading-[1.05] [text-wrap:balance] drop-shadow-[0_4px_18px_rgba(0,0,0,0.9)]">
          The Attic of Granny
        </h1>

        <p className="mt-2 md:mt-3 text-xs sm:text-sm md:text-base text-[#bfb5a8] leading-relaxed max-w-md">
          Scavenge the hammer and two keys, dodge Granny&apos;s sharp ears and Grandpa&apos;s keen sight, and unbar the exit before Day 5 ends.
        </p>

        {/* Compact Difficulty & Hunters row for Landscape */}
        <div className="mt-4 md:mt-6 flex flex-wrap items-center gap-3">
          <div
            role="group"
            aria-label="Difficulty selection"
            className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#141116] border border-[#2c2528]"
          >
            {DIFFICULTIES.map((d) => {
              const active = d === difficulty;
              return (
                <button
                  key={d}
                  type="button"
                  onClick={() => onSelectDifficulty(d)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#8c2720] text-[#f5efe6]'
                      : 'text-[#aba093] hover:text-[#f0e8dc] hover:bg-[#1f1a22]'
                  }`}
                >
                  {DIFFICULTY_CONFIGS[d].label}
                </button>
              );
            })}
          </div>

          <div
            role="group"
            aria-label="Enemy selection"
            className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#141116] border border-[#2c2528]"
          >
            {ENEMY_OPTIONS.map((opt) => {
              const active = opt.id === enemyPreset;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onSelectEnemyPreset(opt.id)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#3d2d22] text-[#f4e4c7]'
                      : 'text-[#aba093] hover:text-[#f0e8dc] hover:bg-[#1f1a22]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <p className="mt-1.5 text-[11px] md:text-xs text-[#9e9488] min-h-[1.1rem]">
          {cfg.description}
        </p>

        {/* Primary CTA + Menu */}
        <div className="mt-4 md:mt-6 flex flex-wrap items-center gap-3">
          <button
            type="button"
            data-start="true"
            onClick={onStart}
            className="px-7 py-3 rounded-lg bg-[#9b2922] hover:bg-[#b5332b] active:bg-[#7c201a] text-[#f7f1e8] font-semibold text-sm tracking-wide transition-colors shadow-[0_6px_24px_rgba(155,41,34,0.45)] border border-[#c74e44]/40 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Start Game
          </button>

          <button
            type="button"
            data-testid="open-menu-btn"
            onClick={onOpenMenu}
            className="inline-flex items-center gap-2 px-5 py-3 rounded-lg bg-[#19141b] hover:bg-[#241d27] text-[#e8dfd3] font-semibold text-sm border border-[#3a2f36] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <SlidersHorizontal className="w-4 h-4 text-[#e0b25c]" />
            <span>Menu</span>
          </button>
        </div>
      </div>

      {/* Bottom control hint */}
      <div className="relative z-10 text-[11px] text-[#8f857b] tracking-wide hidden sm:block">
        WASD / Arrows Move · Drag or Arrow Keys Look · E Interact · C Sneak · Q Throw Urn / Pepper · Esc Pause
      </div>
    </div>
  );
}
