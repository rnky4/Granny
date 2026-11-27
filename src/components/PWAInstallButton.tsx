import { Download, CheckCircle2, Smartphone } from 'lucide-react';
import { useState } from 'react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export function PWAInstallButton({ compact = false }: PWAInstallButtonProps) {
  const { canInstall, isInstalled, isIos, promptInstall } = usePWAInstall();
  const [showInstructions, setShowInstructions] = useState(false);

  if (isInstalled) {
    return (
      <div className="inline-flex items-center gap-2 px-3 py-2 rounded-lg bg-[#182219] border border-[#2f4931] text-xs font-medium text-[#8bc990]">
        <CheckCircle2 className="w-4 h-4 shrink-0" />
        <span>Installed App</span>
      </div>
    );
  }

  const handleClick = async () => {
    if (canInstall) {
      const outcome = await promptInstall();
      if (outcome === 'unavailable') {
        setShowInstructions((v) => !v);
      }
    } else {
      setShowInstructions((v) => !v);
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        onClick={handleClick}
        className={`inline-flex items-center justify-center gap-2 rounded-lg bg-[#1d1820] hover:bg-[#2a222f] text-[#efe5d8] border border-[#4a3b42] font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
          compact ? 'px-3.5 py-2 text-xs' : 'px-4 py-2.5 text-xs'
        }`}
      >
        {canInstall ? (
          <Download className="w-4 h-4 shrink-0 text-[#e0b25c]" />
        ) : (
          <Smartphone className="w-4 h-4 shrink-0 text-[#e0b25c]" />
        )}
        <span>{canInstall ? 'Install Mobile App' : 'Install / Android APK Info'}</span>
      </button>

      {showInstructions && (
        <div className="p-3 rounded-lg bg-[#161218] border border-[#382d33] text-[11px] text-[#c4b9ac] leading-relaxed space-y-1.5">
          {isIos ? (
            <p>
              Tap <strong className="text-[#f0e8dc]">Share</strong> in Safari and select{' '}
              <strong className="text-[#f0e8dc]">Add to Home Screen</strong> for fullscreen landscape play.
            </p>
          ) : (
            <p>
              In Android Chrome, open the browser menu (<strong className="text-[#f0e8dc]">⋮</strong>) and tap{' '}
              <strong className="text-[#f0e8dc]">Install app</strong> /{' '}
              <strong className="text-[#f0e8dc]">Add to Home screen</strong> to play offline in fullscreen landscape.
            </p>
          )}
          <p className="text-[#9e9488]">
            Need a standalone <span className="text-[#e2c282]">.apk</span> file? Export the built{' '}
            <code className="text-[#e8e0d5]">dist/</code> folder with{' '}
            <strong className="text-[#f0e8dc]">Capacitor</strong> or{' '}
            <strong className="text-[#f0e8dc]">PWABuilder</strong> — native APK compilation requires Android SDK/Gradle outside the browser.
          </p>
        </div>
      )}
    </div>
  );
}
