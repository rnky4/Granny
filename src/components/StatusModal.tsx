import { DIFFICULTY_CONFIGS, type EnemyPreset, type HudSnapshot } from '../game/types';

interface StatusModalProps {
  hud: HudSnapshot;
  onResume: () => void;
  onOpenMenu: () => void;
  onRestart: () => void;
  onMainMenu: () => void;
}

const ENEMY_LABELS: Record<EnemyPreset, string> = {
  both: 'Granny & Grandpa',
  granny: 'Granny Only',
  grandpa: 'Grandpa Only',
};

function formatClock(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function StatusModal({
  hud,
  onResume,
  onOpenMenu,
  onRestart,
  onMainMenu,
}: StatusModalProps) {
  if (
    hud.phase !== 'paused' &&
    hud.phase !== 'gameover' &&
    hud.phase !== 'victory'
  ) {
    return null;
  }

  const locksDone =
    (hud.exitProgress.planksRemoved ? 1 : 0) +
    (hud.exitProgress.padlockUnlocked ? 1 : 0) +
    (hud.exitProgress.masterUnlocked ? 1 : 0);

  const isVictory = hud.phase === 'victory';
  const isGameOver = hud.phase === 'gameover';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="modal-heading"
      className="fixed inset-0 z-40 flex items-center justify-center p-4 sm:p-6 bg-[#070508]/84"
    >
      <div className="w-full max-w-md max-h-[92vh] overflow-y-auto rounded-xl bg-[#130f14] border border-[#3a2d31] p-6 sm:p-7 shadow-[0_20px_60px_rgba(0,0,0,0.85)]">
        <div className="text-xs font-medium tracking-wide text-[#b59457]">
          {DIFFICULTY_CONFIGS[hud.difficulty].label} Mode · {ENEMY_LABELS[hud.enemyPreset]}
        </div>

        <h2
          id="modal-heading"
          className={`mt-1.5 font-display text-2xl sm:text-3xl font-bold tracking-tight ${
            isVictory
              ? 'text-[#e5be72]'
              : isGameOver
              ? 'text-[#d9483f]'
              : 'text-[#f0e8dc]'
          }`}
        >
          {isVictory
            ? 'You Escaped the Manor'
            : isGameOver
            ? 'You Did Not Escape'
            : 'Game Paused'}
        </h2>

        <p className="mt-2 text-xs sm:text-sm text-[#b3a89c]">
          {isVictory
            ? 'You broke the barricade, unlocked the deadbolt, and slipped into the night.'
            : isGameOver
            ? 'Day 5 ended with the front exit still barred. The house keeps you.'
            : 'Take a breath in the dark. Listen closely before moving again.'}
        </p>

        {/* 3 Tabular Stat Tiles */}
        <div className="mt-5 grid grid-cols-3 gap-2.5">
          <div className="p-2.5 sm:p-3 rounded-lg bg-[#1a141b] border border-[#2c2228]">
            <div className="text-[11px] text-[#8e8478]">Day</div>
            <div className="mt-0.5 text-base sm:text-lg font-bold text-[#f0e8dc] font-mono-nums">
              {hud.day}/{hud.maxDays}
            </div>
          </div>
          <div className="p-2.5 sm:p-3 rounded-lg bg-[#1a141b] border border-[#2c2228]">
            <div className="text-[11px] text-[#8e8478]">Exit Locks</div>
            <div className="mt-0.5 text-base sm:text-lg font-bold text-[#f0e8dc] font-mono-nums">
              {locksDone}/3
            </div>
          </div>
          <div className="p-2.5 sm:p-3 rounded-lg bg-[#1a141b] border border-[#2c2228]">
            <div className="text-[11px] text-[#8e8478]">Time</div>
            <div className="mt-0.5 text-base sm:text-lg font-bold text-[#f0e8dc] font-mono-nums">
              {formatClock(hud.elapsedSeconds)}
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className="mt-6 flex flex-wrap gap-2.5">
          {hud.phase === 'paused' ? (
            <button
              type="button"
              onClick={onResume}
              className="flex-1 px-4 py-2.5 rounded-lg bg-[#9b2922] hover:bg-[#b5332b] text-[#f7f1e8] text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              Resume
            </button>
          ) : (
            <button
              type="button"
              data-start="true"
              onClick={onRestart}
              className="flex-1 px-4 py-2.5 rounded-lg bg-[#9b2922] hover:bg-[#b5332b] text-[#f7f1e8] text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              {isVictory ? 'Play Again' : 'Try Again'}
            </button>
          )}

          {hud.phase === 'paused' && (
            <button
              type="button"
              onClick={onOpenMenu}
              className="px-4 py-2.5 rounded-lg bg-[#241c27] hover:bg-[#312635] text-[#f0e4d2] text-sm font-medium border border-[#42343d] transition-colors cursor-pointer whitespace-nowrap"
            >
              Menu
            </button>
          )}

          {hud.phase === 'paused' && (
            <button
              type="button"
              onClick={onRestart}
              className="px-4 py-2.5 rounded-lg bg-[#221b23] hover:bg-[#2d242e] text-[#e8e0d5] text-sm font-medium border border-[#3a2f38] transition-colors cursor-pointer whitespace-nowrap"
            >
              Restart
            </button>
          )}

          <button
            type="button"
            onClick={onMainMenu}
            className="px-4 py-2.5 rounded-lg bg-[#19141a] hover:bg-[#251e26] text-[#c4b9ac] text-sm font-medium border border-[#2f262d] transition-colors cursor-pointer whitespace-nowrap"
          >
            Main Menu
          </button>
        </div>
      </div>
    </div>
  );
}
