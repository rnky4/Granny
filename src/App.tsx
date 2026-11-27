import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHud } from './components/GameHud';
import { LandscapeGuard } from './components/LandscapeGuard';
import { MenuModal } from './components/MenuModal';
import { StatusModal } from './components/StatusModal';
import { TitleScreen } from './components/TitleScreen';
import { TouchControls } from './components/TouchControls';
import { HorrorSceneEngine } from './game/HorrorSceneEngine';
import {
  DEFAULT_SETTINGS,
  type Difficulty,
  type EnemyPreset,
  type GameSettings,
  type HudSnapshot,
} from './game/types';

const SETTINGS_STORAGE_KEY = 'granny3d_settings_v1';

function loadSavedSettings(): GameSettings {
  try {
    const raw = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<GameSettings>;
    return {
      difficulty:
        parsed.difficulty === 'practice' || parsed.difficulty === 'normal' || parsed.difficulty === 'nightmare'
          ? parsed.difficulty
          : DEFAULT_SETTINGS.difficulty,
      enemyPreset:
        parsed.enemyPreset === 'both' || parsed.enemyPreset === 'granny' || parsed.enemyPreset === 'grandpa'
          ? parsed.enemyPreset
          : DEFAULT_SETTINGS.enemyPreset,
      volume:
        typeof parsed.volume === 'number' && parsed.volume >= 0 && parsed.volume <= 1
          ? parsed.volume
          : DEFAULT_SETTINGS.volume,
      sfxEnabled: typeof parsed.sfxEnabled === 'boolean' ? parsed.sfxEnabled : DEFAULT_SETTINGS.sfxEnabled,
      lookSensitivity:
        typeof parsed.lookSensitivity === 'number' && parsed.lookSensitivity >= 0.5 && parsed.lookSensitivity <= 2.0
          ? parsed.lookSensitivity
          : DEFAULT_SETTINGS.lookSensitivity,
      touchControls:
        parsed.touchControls === 'auto' || parsed.touchControls === 'on' || parsed.touchControls === 'off'
          ? parsed.touchControls
          : DEFAULT_SETTINGS.touchControls,
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  difficulty: 'normal',
  enemyPreset: 'both',
  day: 1,
  maxDays: 5,
  elapsedSeconds: 0,
  heldItem: null,
  exitProgress: {
    planksRemoved: false,
    padlockUnlocked: false,
    masterUnlocked: false,
  },
  grannyActive: true,
  grannyState: 'PATROL',
  grannyDistance: 18,
  grandpaActive: true,
  grandpaState: 'PATROL',
  grandpaDistance: 18,
  caughtBy: null,
  noiseLevel: 0,
  isCrouching: false,
  isHiding: false,
  currentRoom: 'bedroom',
  promptText: null,
  statusBanner: null,
  muted: false,
  pointerLocked: false,
  modelsLoaded: false,
};

export default function App() {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<HorrorSceneEngine | null>(null);

  const [settings, setSettings] = useState<GameSettings>(loadSavedSettings);
  const [hud, setHud] = useState<HudSnapshot>(INITIAL_HUD);
  const [menuOpen, setMenuOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isTouchViewport, setIsTouchViewport] = useState(false);

  const hudPhaseRef = useRef(hud.phase);
  const settingsRef = useRef(settings);
  const menuOpenRef = useRef(menuOpen);

  hudPhaseRef.current = hud.phase;
  settingsRef.current = settings;
  menuOpenRef.current = menuOpen;

  // Detect touch / compact landscape viewport for auto touch controls
  useEffect(() => {
    const check = () => {
      const coarse = window.matchMedia('(pointer: coarse)').matches;
      setIsTouchViewport(coarse || window.innerWidth < 1024);
    };
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  // Track fullscreen state
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Sync document.body.dataset.state
  useEffect(() => {
    const mapped =
      hud.phase === 'victory'
        ? 'gameover'
        : hud.phase === 'caught'
        ? 'playing'
        : hud.phase;
    document.body.dataset.state = mapped;
  }, [hud.phase]);

  // Mount Three.js engine once
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount) return;

    const params = new URLSearchParams(window.location.search);
    const autostart = params.get('autostart') === '1';

    const engine = new HorrorSceneEngine(mount, settingsRef.current, autostart, (snapshot) => {
      setHud(snapshot);
    });
    engineRef.current = engine;
    document.body.dataset.state = autostart ? 'playing' : 'title';

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleUpdateSettings = useCallback((next: GameSettings) => {
    setSettings(next);
    try {
      window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore storage failure
    }
    engineRef.current?.updateSettings(next);
    engineRef.current?.playUiClick();
  }, []);

  const handleSelectDifficulty = useCallback(
    (difficulty: Difficulty) => {
      handleUpdateSettings({ ...settingsRef.current, difficulty });
    },
    [handleUpdateSettings],
  );

  const handleSelectEnemyPreset = useCallback(
    (enemyPreset: EnemyPreset) => {
      handleUpdateSettings({ ...settingsRef.current, enemyPreset });
    },
    [handleUpdateSettings],
  );

  const toggleLandscapeFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen?.();
        const orientation = window.screen?.orientation as unknown as {
          lock?: (mode: string) => Promise<void>;
        };
        await orientation?.lock?.('landscape').catch(() => undefined);
      } else {
        await document.exitFullscreen?.();
      }
    } catch {
      // Ignore browser fullscreen/orientation lock denials
    }
  }, []);

  const handleStart = useCallback(() => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    setMenuOpen(false);
    document.body.dataset.state = 'playing';
    const cur = settingsRef.current;
    engineRef.current?.startNewGame(cur.difficulty, cur.enemyPreset);
  }, []);

  const handlePause = useCallback(() => {
    const phase = hudPhaseRef.current;
    if (phase === 'playing') {
      engineRef.current?.setPhase('paused');
    } else if (phase === 'paused') {
      setMenuOpen(false);
      engineRef.current?.setPhase('playing');
    }
  }, []);

  const handleRestart = useCallback(() => {
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur();
    }
    setMenuOpen(false);
    const cur = settingsRef.current;
    engineRef.current?.startNewGame(cur.difficulty, cur.enemyPreset);
  }, []);

  const handleMainMenu = useCallback(() => {
    setMenuOpen(false);
    engineRef.current?.setPhase('title');
  }, []);

  const handleToggleMute = useCallback(() => {
    engineRef.current?.toggleMute();
  }, []);

  const handleOpenMenu = useCallback(() => {
    engineRef.current?.playUiClick();
    setMenuOpen(true);
  }, []);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const phase = hudPhaseRef.current;

      if (menuOpenRef.current && e.code === 'Escape') {
        e.preventDefault();
        setMenuOpen(false);
        return;
      }

      if (phase === 'title' && !menuOpenRef.current && (e.code === 'Enter' || e.code === 'Space')) {
        e.preventDefault();
        handleStart();
        return;
      }

      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (phase === 'playing' || phase === 'paused') {
          e.preventDefault();
          handlePause();
        }
        return;
      }

      if (e.code === 'KeyM') {
        e.preventDefault();
        handleToggleMute();
        return;
      }

      if (e.code === 'KeyR' && phase === 'playing') {
        e.preventDefault();
        handleRestart();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleStart, handlePause, handleToggleMute, handleRestart]);

  const showTouchControls =
    hud.phase === 'playing' &&
    !menuOpen &&
    (settings.touchControls === 'on' ||
      (settings.touchControls === 'auto' && isTouchViewport));

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#08070a]">
      <div
        ref={canvasMountRef}
        className="fixed inset-0 w-full h-full"
        aria-label="3D Horror Mansion Viewport"
      />

      {hud.phase === 'title' && (
        <TitleScreen
          difficulty={settings.difficulty}
          enemyPreset={settings.enemyPreset}
          isFullscreen={isFullscreen}
          onSelectDifficulty={handleSelectDifficulty}
          onSelectEnemyPreset={handleSelectEnemyPreset}
          onOpenMenu={handleOpenMenu}
          onToggleFullscreen={toggleLandscapeFullscreen}
          onStart={handleStart}
        />
      )}

      {(hud.phase === 'playing' || hud.phase === 'caught') && (
        <GameHud
          hud={hud}
          showTouchControls={showTouchControls}
          isFullscreen={isFullscreen}
          onToggleMute={handleToggleMute}
          onToggleFullscreen={toggleLandscapeFullscreen}
          onPause={handlePause}
          onRestart={handleRestart}
        />
      )}

      <TouchControls
        visible={showTouchControls}
        isCrouching={hud.isCrouching}
        isHiding={hud.isHiding}
        hasPrompt={Boolean(hud.promptText)}
        heldItem={hud.heldItem}
        onMove={(f, r) => engineRef.current?.setVirtualMove(f, r)}
        onLookDelta={(dx, dy) => engineRef.current?.applyLookDelta(dx, dy)}
        onToggleCrouch={() =>
          engineRef.current?.setVirtualCrouch(!hud.isCrouching)
        }
        onInteract={() => engineRef.current?.triggerInteract()}
        onThrow={() => engineRef.current?.triggerDropItem()}
      />

      <StatusModal
        hud={hud}
        onResume={handlePause}
        onOpenMenu={handleOpenMenu}
        onRestart={handleRestart}
        onMainMenu={handleMainMenu}
      />

      <MenuModal
        open={menuOpen}
        inActiveMatch={hud.phase === 'paused'}
        settings={settings}
        muted={hud.muted}
        isFullscreen={isFullscreen}
        onUpdateSettings={handleUpdateSettings}
        onToggleMute={handleToggleMute}
        onToggleLandscapeFullscreen={toggleLandscapeFullscreen}
        onClose={() => setMenuOpen(false)}
        onStartOrRestart={handleStart}
      />

      <LandscapeGuard onEnterLandscapeFullscreen={toggleLandscapeFullscreen} />
    </main>
  );
}
