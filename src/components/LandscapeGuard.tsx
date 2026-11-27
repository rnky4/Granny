import { RotateCw } from 'lucide-react';
import { useEffect, useState } from 'react';

interface LandscapeGuardProps {
  onEnterLandscapeFullscreen: () => void;
}

export function LandscapeGuard({ onEnterLandscapeFullscreen }: LandscapeGuardProps) {
  const [isPortraitMobile, setIsPortraitMobile] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const check = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      const coarse = window.matchMedia('(pointer: coarse)').matches;
      setIsPortraitMobile((coarse || w < 768) && h > w);
    };
    check();
    window.addEventListener('resize', check);
    window.addEventListener('orientationchange', check);
    return () => {
      window.removeEventListener('resize', check);
      window.removeEventListener('orientationchange', check);
    };
  }, []);

  if (!isPortraitMobile || dismissed) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Landscape mode recommended"
      className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-[#08070a]/96"
    >
      <div className="max-w-xs w-full rounded-xl bg-[#141016] border border-[#3c2f34] p-6 text-center shadow-[0_20px_50px_rgba(0,0,0,0.85)]">
        <div className="mx-auto w-12 h-12 rounded-full bg-[#24191e] border border-[#4a3236] flex items-center justify-center text-[#e0b25c]">
          <RotateCw className="w-6 h-6" />
        </div>
        <h2 className="mt-4 font-display text-xl font-bold text-[#f0e8dc]">
          Rotate to Landscape
        </h2>
        <p className="mt-2 text-xs text-[#bfb5a8] leading-relaxed">
          The Attic of Granny is designed for widescreen landscape play with dual-thumb controls.
        </p>
        <div className="mt-5 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onEnterLandscapeFullscreen}
            className="w-full px-4 py-2.5 rounded-lg bg-[#9b2922] hover:bg-[#b5332b] text-[#f7f1e8] text-xs font-semibold cursor-pointer transition-colors"
          >
            Lock Landscape &amp; Fullscreen
          </button>
          <button
            type="button"
            onClick={() => setDismissed(true)}
            className="w-full px-4 py-2 rounded-lg bg-[#1d171f] hover:bg-[#27202b] text-[#bfb5a8] text-xs font-medium border border-[#352b31] cursor-pointer transition-colors"
          >
            Continue Anyway
          </button>
        </div>
      </div>
    </div>
  );
}
