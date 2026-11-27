export type GamePhase = 'title' | 'playing' | 'paused' | 'caught' | 'gameover' | 'victory';

export type Difficulty = 'practice' | 'normal' | 'nightmare';

export type EnemyPreset = 'both' | 'granny' | 'grandpa';

export type GrannyBehavior = 'PATROL' | 'INVESTIGATE' | 'CHASE' | 'STUNNED';

export type ItemId = 'hammer' | 'padlock_key' | 'master_key' | 'vase' | 'stun_pepper';

export type RoomId =
  | 'bedroom'
  | 'library'
  | 'parlor'
  | 'kitchen'
  | 'cellar'
  | 'workshop'
  | 'hallway';

export interface Vec2 {
  x: number;
  z: number;
}

export interface GameSettings {
  difficulty: Difficulty;
  enemyPreset: EnemyPreset;
  volume: number; // 0..1
  sfxEnabled: boolean;
  lookSensitivity: number; // 0.5..2.0
  touchControls: 'auto' | 'on' | 'off';
}

export const DEFAULT_SETTINGS: GameSettings = {
  difficulty: 'normal',
  enemyPreset: 'both',
  volume: 0.75,
  sfxEnabled: true,
  lookSensitivity: 1.0,
  touchControls: 'auto',
};

export interface ExitProgress {
  planksRemoved: boolean;
  padlockUnlocked: boolean;
  masterUnlocked: boolean;
}

export interface InteractableState {
  id: string;
  kind: 'item' | 'drawer' | 'door' | 'hiding' | 'exit_door' | 'bell_trap';
  label: string;
  x: number;
  z: number;
  room: RoomId;
  itemId?: ItemId;
  opened?: boolean;
  locked?: boolean;
  containedItem?: ItemId;
  collected?: boolean;
}

export interface HudSnapshot {
  phase: GamePhase;
  difficulty: Difficulty;
  enemyPreset: EnemyPreset;
  day: number;
  maxDays: number;
  elapsedSeconds: number;
  heldItem: ItemId | null;
  exitProgress: ExitProgress;
  grannyActive: boolean;
  grannyState: GrannyBehavior;
  grannyDistance: number;
  grandpaActive: boolean;
  grandpaState: GrannyBehavior;
  grandpaDistance: number;
  caughtBy: 'granny' | 'grandpa' | null;
  noiseLevel: number;
  isCrouching: boolean;
  isHiding: boolean;
  currentRoom: RoomId;
  promptText: string | null;
  statusBanner: string | null;
  muted: boolean;
  pointerLocked: boolean;
  modelsLoaded: boolean;
}

export interface DifficultyConfig {
  label: string;
  description: string;
  grannyPatrolSpeed: number;
  grannyChaseSpeed: number;
  grannySightRange: number;
  grannyHearingMultiplier: number;
  spiderActive: boolean;
  maxDays: number;
}

export const DIFFICULTY_CONFIGS: Record<Difficulty, DifficultyConfig> = {
  practice: {
    label: 'Practice',
    description: 'Granny & Grandpa patrol slowly and forgive footsteps.',
    grannyPatrolSpeed: 2.05,
    grannyChaseSpeed: 3.0,
    grannySightRange: 9.0,
    grannyHearingMultiplier: 0.55,
    spiderActive: false,
    maxDays: 5,
  },
  normal: {
    label: 'Normal',
    description: 'Granny hunts by sound; Grandpa guards corridors with sharp eyes.',
    grannyPatrolSpeed: 2.8,
    grannyChaseSpeed: 4.3,
    grannySightRange: 13.5,
    grannyHearingMultiplier: 1.0,
    spiderActive: true,
    maxDays: 5,
  },
  nightmare: {
    label: 'Nightmare',
    description: 'Relentless pursuit, keen hearing, and deadly cellar ambush.',
    grannyPatrolSpeed: 3.45,
    grannyChaseSpeed: 5.1,
    grannySightRange: 16.5,
    grannyHearingMultiplier: 1.35,
    spiderActive: true,
    maxDays: 5,
  },
};

export const ITEM_METADATA: Record<
  ItemId,
  { name: string; role: string; accent: string }
> = {
  hammer: {
    name: 'Rusty Hammer',
    role: 'Break exit door planks',
    accent: '#c27a48',
  },
  padlock_key: {
    name: 'Padlock Key',
    role: 'Unlock the iron padlock',
    accent: '#9ca3af',
  },
  master_key: {
    name: 'Master Key',
    role: 'Unlock the main exit deadbolt',
    accent: '#d9a441',
  },
  vase: {
    name: 'Cracked Urn',
    role: 'Throw [Q] to lure Granny',
    accent: '#9d6b53',
  },
  stun_pepper: {
    name: 'Pepper Jar',
    role: 'Throw [Q] to stun Granny/Grandpa',
    accent: '#d9483b',
  },
};
