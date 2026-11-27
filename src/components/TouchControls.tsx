import { useRef, useState } from 'react';
import type { ItemId } from '../game/types';

interface TouchControlsProps {
  visible: boolean;
  isCrouching: boolean;
  isHiding: boolean;
  hasPrompt: boolean;
  heldItem: ItemId | null;
  onMove: (forward: number, right: number) => void;
  onLookDelta: (dx: number, dy: number) => void;
  onToggleCrouch: () => void;
  onInteract: () => void;
  onThrow: () => void;
}

export function TouchControls({
  visible,
  isCrouching,
  isHiding,
  hasPrompt,
  heldItem,
  onMove,
  onLookDelta,
  onToggleCrouch,
  onInteract,
  onThrow,
}: TouchControlsProps) {
  const [knobOffset, setKnobOffset] = useState({ x: 0, y: 0 });
  const padRef = useRef<HTMLDivElement | null>(null);
  const padPointerId = useRef<number | null>(null);
  const lookPointerId = useRef<number | null>(null);
  const lastLookPos = useRef({ x: 0, y: 0 });

  if (!visible) return null;

  const updateStick = (clientX: number, clientY: number) => {
    const el = padRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.38;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxR && dist > 0) {
      dx = (dx / dist) * maxR;
      dy = (dy / dist) * maxR;
    }
    setKnobOffset({ x: dx, y: dy });
    const right = Math.abs(dx) < 6 ? 0 : dx / maxR;
    const forward = Math.abs(dy) < 6 ? 0 : -dy / maxR;
    onMove(forward, right);
  };

  const resetStick = () => {
    padPointerId.current = null;
    setKnobOffset({ x: 0, y: 0 });
    onMove(0, 0);
  };

  return (
    <div
      data-testid="touch-controls"
      className="fixed inset-0 z-20 pointer-events-none select-none"
    >
      {/* Right-half invisible look touch surface */}
      <div
        aria-label="Look area"
        className="fixed top-14 bottom-24 right-0 left-[42%] pointer-events-auto touch-none"
        onPointerDown={(e) => {
          lookPointerId.current = e.pointerId;
          lastLookPos.current = { x: e.clientX, y: e.clientY };
          e.currentTarget.setPointerCapture(e.pointerId);
        }}
        onPointerMove={(e) => {
          if (lookPointerId.current !== e.pointerId) return;
          const dx = e.clientX - lastLookPos.current.x;
          const dy = e.clientY - lastLookPos.current.y;
          lastLookPos.current = { x: e.clientX, y: e.clientY };
          onLookDelta(dx, dy);
        }}
        onPointerUp={(e) => {
          if (lookPointerId.current === e.pointerId) {
            lookPointerId.current = null;
          }
        }}
        onPointerCancel={() => {
          lookPointerId.current = null;
        }}
      />

      {/* Bottom-left virtual thumbstick (above held item bar or beside it in landscape) */}
      <div
        ref={padRef}
        aria-label="Movement joystick"
        onPointerDown={(e) => {
          padPointerId.current = e.pointerId;
          e.currentTarget.setPointerCapture(e.pointerId);
          updateStick(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (padPointerId.current !== e.pointerId) return;
          updateStick(e.clientX, e.clientY);
        }}
        onPointerUp={(e) => {
          if (padPointerId.current === e.pointerId) resetStick();
        }}
        onPointerCancel={resetStick}
        className="fixed left-4 bottom-3 w-28 h-28 rounded-full bg-[#120e14]/75 border border-[#4a3c42] pointer-events-auto touch-none flex items-center justify-center shadow-[0_8px_24px_rgba(0,0,0,0.55)]"
      >
        <div className="w-10 h-10 rounded-full border border-[#3a2f35]" />
        <div
          className="absolute w-11 h-11 rounded-full bg-[#c89f54]/85 border-2 border-[#f4e5c8] shadow-md"
          style={{
            transform: `translate(${knobOffset.x}px, ${knobOffset.y}px)`,
          }}
        />
      </div>

      {/* Bottom-right landscape action buttons */}
      <div className="fixed right-4 bottom-3 flex items-end gap-2.5 pointer-events-auto">
        <button
          type="button"
          onClick={onToggleCrouch}
          className={`px-3.5 py-3 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
            isCrouching
              ? 'bg-[#8c2720]/90 border-[#d6635b] text-[#f7f1e8]'
              : 'bg-[#120e14]/85 border-[#3f3338] text-[#e5dbd0]'
          }`}
        >
          {isCrouching ? 'Standing' : 'Sneak'}
        </button>

        {heldItem && (
          <button
            type="button"
            onClick={onThrow}
            className="px-3.5 py-3 rounded-lg bg-[#271b18]/90 hover:bg-[#382621] border border-[#724e3c] text-xs font-semibold text-[#f3ddc1] cursor-pointer whitespace-nowrap"
          >
            {heldItem === 'stun_pepper' ? 'Throw Pepper' : 'Throw [Q]'}
          </button>
        )}

        <button
          type="button"
          onClick={onInteract}
          className={`px-4 py-3.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer whitespace-nowrap shadow-lg ${
            hasPrompt || isHiding
              ? 'bg-[#9b2922] border-[#e07065] text-[#fff6ea]'
              : 'bg-[#171219]/88 border-[#47393f] text-[#ded3c5]'
          }`}
        >
          {isHiding ? 'Exit Cover' : 'Interact'}
        </button>
      </div>
    </div>
  );
}
