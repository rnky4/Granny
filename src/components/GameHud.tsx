import { Maximize2 } from 'lucide-react';
import { ITEM_METADATA, type HudSnapshot, type RoomId } from '../game/types';

interface GameHudProps {
  hud: HudSnapshot;
  showTouchControls: boolean;
  isFullscreen: boolean;
  onToggleMute: () => void;
  onToggleFullscreen: () => void;
  onPause: () => void;
  onRestart: () => void;
}

const ROOM_LABELS: Record<RoomId, string> = {
  bedroom: 'Bedroom',
  library: 'Library',
  parlor: 'Fireplace Parlor',
  kitchen: 'Kitchen',
  cellar: 'Spider Cellar',
  workshop: 'Workshop',
  hallway: 'Grand Hallway',
};

function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function GameHud({
  hud,
  showTouchControls,
  isFullscreen,
  onToggleMute,
  onToggleFullscreen,
  onPause,
  onRestart,
}: GameHudProps) {
  const minDist = Math.min(
    hud.grannyActive ? hud.grannyDistance : 99,
    hud.grandpaActive ? hud.grandpaDistance : 99,
  );
  const someoneChasing =
    (hud.grannyActive && hud.grannyState === 'CHASE') ||
    (hud.grandpaActive && hud.grandpaState === 'CHASE');

  const dangerRatio = someoneChasing
    ? 1
    : minDist < 9
    ? Math.max(0, 1 - minDist / 9) * 0.75
    : 0;

  const heldMeta = hud.heldItem ? ITEM_METADATA[hud.heldItem] : null;
  const locksDone =
    (hud.exitProgress.planksRemoved ? 1 : 0) +
    (hud.exitProgress.padlockUnlocked ? 1 : 0) +
    (hud.exitProgress.masterUnlocked ? 1 : 0);

  let alertText: string | null = null;
  let alertTone: 'danger' | 'warn' | 'calm' = 'calm';
  if (hud.grannyActive && hud.grannyState === 'CHASE') {
    alertText = 'Granny sees you! Hide or break line of sight';
    alertTone = 'danger';
  } else if (hud.grandpaActive && hud.grandpaState === 'CHASE') {
    alertText = 'Grandpa spotted you! Escape his cane!';
    alertTone = 'danger';
  } else if (hud.grannyActive && hud.grannyState === 'STUNNED') {
    alertText = 'Granny is stunned by pepper!';
    alertTone = 'warn';
  } else if (hud.grandpaActive && hud.grandpaState === 'STUNNED') {
    alertText = 'Grandpa is stunned by pepper!';
    alertTone = 'warn';
  } else if (hud.grannyActive && hud.grannyState === 'INVESTIGATE') {
    alertText = 'Granny heard a noise nearby';
    alertTone = 'warn';
  } else if (hud.grandpaActive && hud.grandpaState === 'INVESTIGATE') {
    alertText = 'Grandpa is checking the hall';
    alertTone = 'warn';
  }

  return (
    <div className="fixed inset-0 z-10 pointer-events-none select-none">
      {/* Peripheral proximity / chase crimson vignette */}
      {dangerRatio > 0.05 && (
        <div
          aria-hidden="true"
          className="fixed inset-0 pointer-events-none transition-opacity duration-200"
          style={{
            opacity: dangerRatio,
            background:
              'radial-gradient(circle at center, transparent 52%, rgba(125, 16, 14, 0.55) 100%)',
          }}
        />
      )}

      {/* Caught Day-transition blackout/sting overlay */}
      {hud.phase === 'caught' && (
        <div
          aria-live="assertive"
          className="fixed inset-0 z-30 flex items-center justify-center bg-[#090405]/90"
        >
          <div className="text-center">
            <div className="font-display text-3xl md:text-5xl font-bold text-[#c9342b] tracking-wider">
              {hud.caughtBy === 'grandpa' ? 'Grandpa Found You' : 'Granny Found You'}
            </div>
            <div className="mt-2 text-sm text-[#bfb5a8] font-mono-nums">
              {hud.day >= hud.maxDays
                ? 'Final Night Lost...'
                : `Waking up on Day ${hud.day + 1}...`}
            </div>
          </div>
        </div>
      )}

      {/* Top-Left Cluster: Day Counter, Room & 3-Lock Escape Progress */}
      <div className="fixed top-3 left-3 md:top-5 md:left-6 flex flex-col gap-2">
        <div className="px-3.5 py-2 rounded-lg bg-[#100d12]/88 border border-[#32292d] shadow-[0_8px_24px_rgba(0,0,0,0.65)]">
          <div className="flex items-baseline gap-2.5">
            <span className="text-xs text-[#9d9387] font-medium">Day</span>
            <span className="font-display text-xl md:text-2xl font-bold text-[#f0e8dc] font-mono-nums leading-none">
              {hud.day}/{hud.maxDays}
            </span>
            <span aria-hidden="true" className="text-[#4a3f42]">
              ·
            </span>
            <span className="text-xs text-[#cfc4b6] font-medium">
              {ROOM_LABELS[hud.currentRoom]}
            </span>
            <span aria-hidden="true" className="text-[#4a3f42]">
              ·
            </span>
            <span className="text-xs text-[#9d9387] font-mono-nums">
              {formatClock(hud.elapsedSeconds)}
            </span>
          </div>

          <div className="mt-1.5 flex items-center gap-3 text-xs">
            <span className="text-xs text-[#8e8478]">Exit {locksDone}/3</span>
            <div className="flex items-center gap-2">
              <SealIcon label="Planks" done={hud.exitProgress.planksRemoved} kind="planks" />
              <SealIcon label="Padlock" done={hud.exitProgress.padlockUnlocked} kind="padlock" />
              <SealIcon label="Deadbolt" done={hud.exitProgress.masterUnlocked} kind="key" />
            </div>
          </div>
        </div>

        {hud.statusBanner && (
          <div
            role="status"
            aria-live="polite"
            className="max-w-sm px-3.5 py-2 rounded-md bg-[#161116]/92 border border-[#4c382c] text-xs font-medium text-[#ecdcc4] shadow-lg"
          >
            {hud.statusBanner}
          </div>
        )}
      </div>

      {/* Top-Right Compact Utility Controls */}
      <div className="fixed top-3 right-3 md:top-5 md:right-6 flex items-center gap-2 pointer-events-auto">
        <button
          type="button"
          tabIndex={-1}
          aria-label={isFullscreen ? 'Exit fullscreen' : 'Landscape fullscreen'}
          title={isFullscreen ? 'Exit fullscreen' : 'Landscape fullscreen'}
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleFullscreen();
          }}
          className="w-9 h-9 md:w-10 md:h-10 rounded-lg bg-[#100d12]/88 hover:bg-[#1d1720] border border-[#32292d] flex items-center justify-center text-[#d8cfc2] cursor-pointer transition-colors"
        >
          <Maximize2 className="w-4 h-4" />
        </button>

        <button
          type="button"
          tabIndex={-1}
          aria-label={hud.muted ? 'Unmute audio' : 'Mute audio'}
          title={hud.muted ? 'Unmute [M]' : 'Mute [M]'}
          onClick={(e) => {
            e.currentTarget.blur();
            onToggleMute();
          }}
          className="w-9 h-9 md:w-10 md:h-10 rounded-lg bg-[#100d12]/88 hover:bg-[#1d1720] border border-[#32292d] flex items-center justify-center text-[#d8cfc2] cursor-pointer transition-colors"
        >
          {hud.muted ? (
            <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M11 5L6 9H2v6h4l5 4V5z" />
              <line x1="23" y1="9" x2="17" y2="15" />
              <line x1="17" y1="9" x2="23" y2="15" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M11 5L6 9H2v6h4l5 4V5z" />
              <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
              <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
            </svg>
          )}
        </button>

        <button
          type="button"
          tabIndex={-1}
          aria-label="Restart game"
          title="Restart [R]"
          onClick={(e) => {
            e.currentTarget.blur();
            onRestart();
          }}
          className="w-9 h-9 md:w-10 md:h-10 rounded-lg bg-[#100d12]/88 hover:bg-[#1d1720] border border-[#32292d] flex items-center justify-center text-[#d8cfc2] cursor-pointer transition-colors"
        >
          <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
            <path d="M3 3v5h5" />
          </svg>
        </button>

        <button
          type="button"
          tabIndex={-1}
          aria-label="Pause and Menu"
          title="Menu / Pause [P / Esc]"
          onClick={(e) => {
            e.currentTarget.blur();
            onPause();
          }}
          className="w-9 h-9 md:w-10 md:h-10 rounded-lg bg-[#100d12]/88 hover:bg-[#1d1720] border border-[#32292d] flex items-center justify-center text-[#d8cfc2] cursor-pointer transition-colors"
        >
          <svg viewBox="0 0 24 24" className="w-4 h-4" fill="currentColor">
            <rect x="6" y="4" width="4" height="16" rx="1" />
            <rect x="14" y="4" width="4" height="16" rx="1" />
          </svg>
        </button>
      </div>

      {/* Exact (0,0) Center Crosshair + Context Prompt */}
      <div className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none flex flex-col items-center">
        <div
          className={`w-2 h-2 rounded-full border transition-colors ${
            hud.promptText
              ? 'bg-[#e3b154] border-[#100d12] scale-125'
              : 'bg-[#e8e0d5]/70 border-[#100d12]/80'
          }`}
        />
        {hud.promptText && (
          <div className="mt-4 px-3 py-1.5 rounded bg-[#100d12]/90 border border-[#4a3b32] text-xs font-semibold text-[#f3e6cf] whitespace-nowrap shadow-md">
            {hud.promptText}
          </div>
        )}
      </div>

      {/* Bottom-Left Held Item & Stealth Noise Strip */}
      <div
        className={`fixed bottom-3 md:bottom-5 flex items-end gap-3 transition-all ${
          showTouchControls ? 'left-36' : 'left-3 md:left-6'
        }`}
      >
        <div className="px-3.5 py-2 rounded-lg bg-[#100d12]/88 border border-[#32292d] shadow-[0_8px_24px_rgba(0,0,0,0.65)] min-w-[185px]">
          <div className="flex items-center justify-between gap-4">
            <div>
              <div className="text-[11px] text-[#8e8478]">Held Item</div>
              <div className="text-xs sm:text-sm font-semibold text-[#f0e8dc] mt-0.5">
                {heldMeta ? heldMeta.name : 'Empty Hands'}
              </div>
              {!showTouchControls && (
                <div className="text-[11px] text-[#9d9387]">
                  {heldMeta ? `${heldMeta.role} · [Q] Drop` : 'Search drawers or tables'}
                </div>
              )}
            </div>
            {heldMeta && (
              <span
                className="w-3 h-3 rounded-sm shrink-0 border border-white/20"
                style={{ backgroundColor: heldMeta.accent }}
                aria-hidden="true"
              />
            )}
          </div>

          <div className="mt-2 pt-1.5 border-t border-[#261f23] flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 flex-1">
              <span className="text-[11px] text-[#8e8478]">Noise</span>
              <div className="flex-1 h-1.5 rounded-sm bg-[#211b1f] overflow-hidden">
                <div
                  className="h-full transition-all duration-100"
                  style={{
                    width: `${Math.round(hud.noiseLevel * 100)}%`,
                    backgroundColor:
                      hud.noiseLevel > 0.65
                        ? '#c9342b'
                        : hud.noiseLevel > 0.3
                        ? '#d99a38'
                        : '#6c8b6f',
                  }}
                />
              </div>
            </div>
            <span className="text-[11px] font-medium text-[#c8bfb3]">
              {hud.isHiding
                ? 'Hiding'
                : hud.isCrouching
                ? 'Sneaking'
                : 'Standing'}
            </span>
          </div>
        </div>
      </div>

      {/* Bottom-Right Subtle Elder Alert State (hidden when touch buttons occupy right side) */}
      {!showTouchControls && (
        <div className="fixed bottom-4 right-4 md:bottom-5 md:right-6 hidden sm:block">
          <div className="px-3.5 py-2 rounded-lg bg-[#100d12]/88 border border-[#32292d] text-xs text-[#b5aa9d]">
            {alertText ? (
              <span
                className={
                  alertTone === 'danger'
                    ? 'text-[#e05248] font-semibold'
                    : 'text-[#dca149] font-medium'
                }
              >
                {alertText}
              </span>
            ) : (
              <span>Click canvas to look · [C] Sneak · [E] Interact</span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function SealIcon({
  label,
  done,
  kind,
}: {
  label: string;
  done: boolean;
  kind: 'planks' | 'padlock' | 'key';
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 text-[11px] font-medium ${
        done ? 'text-[#7bb57d] line-through' : 'text-[#cfc4b6]'
      }`}
    >
      <svg
        viewBox="0 0 16 16"
        className="w-3.5 h-3.5 shrink-0"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        aria-hidden="true"
      >
        {kind === 'planks' && (
          <>
            <line x1="2" y1="5" x2="14" y2="5" />
            <line x1="2" y1="11" x2="14" y2="11" />
          </>
        )}
        {kind === 'padlock' && (
          <>
            <rect x="4" y="7" width="8" height="6" rx="1" />
            <path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" />
          </>
        )}
        {kind === 'key' && (
          <>
            <circle cx="5.5" cy="8" r="2.5" />
            <path d="M8 8h6M12 8v2.5" />
          </>
        )}
      </svg>
      <span>{label}</span>
    </span>
  );
}
