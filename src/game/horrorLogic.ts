import {
  DIFFICULTY_CONFIGS,
  type Difficulty,
  type EnemyPreset,
  type ExitProgress,
  type GamePhase,
  type GrannyBehavior,
  type InteractableState,
  type ItemId,
  type Vec2,
} from './types';
import {
  GRANDPA_PATROL_WAYPOINTS,
  GRANDPA_SPAWN,
  GRANNY_SPAWN,
  PATROL_WAYPOINTS,
  PLAYER_SPAWN,
  SPIDER_SPAWN,
  createInitialInteractables,
  findNextPathPoint,
  hasLineOfSight,
  resolveCircleWallCollision,
} from './mansionMap';

export interface SimulationState {
  phase: GamePhase;
  difficulty: Difficulty;
  enemyPreset: EnemyPreset;
  day: number;
  maxDays: number;
  elapsedSeconds: number;
  caughtTimer: number;
  caughtBy: 'granny' | 'grandpa' | null;
  playerPos: Vec2;
  playerYaw: number;
  playerCrouching: boolean;
  playerHiding: boolean;
  hidingSpotId: string | null;
  heldItem: ItemId | null;
  noiseLevel: number;
  lastNoisePos: Vec2 | null;
  exitProgress: ExitProgress;
  interactables: InteractableState[];
  grannyPos: Vec2;
  grannyYaw: number;
  grannyBehavior: GrannyBehavior;
  grannyTarget: Vec2;
  grannyPatrolIndex: number;
  grannyAlertTimer: number;
  grannyStunTimer: number;
  grannyAttackWindup: number;
  grandpaPos: Vec2;
  grandpaYaw: number;
  grandpaBehavior: GrannyBehavior;
  grandpaTarget: Vec2;
  grandpaPatrolIndex: number;
  grandpaAlertTimer: number;
  grandpaStunTimer: number;
  grandpaAttackWindup: number;
  spiderPos: Vec2;
  spiderYaw: number;
  spiderPhase: number;
  statusBanner: string | null;
  statusBannerTimer: number;
}

export function isGrannyActive(preset: EnemyPreset): boolean {
  return preset !== 'grandpa';
}

export function isGrandpaActive(preset: EnemyPreset): boolean {
  return preset !== 'granny';
}

function getItemLabel(itemId: ItemId): string {
  switch (itemId) {
    case 'hammer':
      return 'Rusty Hammer';
    case 'padlock_key':
      return 'Padlock Key';
    case 'master_key':
      return 'Master Key';
    case 'stun_pepper':
      return 'Pepper Jar';
    case 'vase':
    default:
      return 'Cracked Urn';
  }
}

export function createSimulationState(
  difficulty: Difficulty = 'normal',
  phase: GamePhase = 'title',
  enemyPreset: EnemyPreset = 'both',
): SimulationState {
  const cfg = DIFFICULTY_CONFIGS[difficulty];
  return {
    phase,
    difficulty,
    enemyPreset,
    day: 1,
    maxDays: cfg.maxDays,
    elapsedSeconds: 0,
    caughtTimer: 0,
    caughtBy: null,
    playerPos: { ...PLAYER_SPAWN },
    playerYaw: -Math.PI / 2,
    playerCrouching: false,
    playerHiding: false,
    hidingSpotId: null,
    heldItem: null,
    noiseLevel: 0,
    lastNoisePos: null,
    exitProgress: {
      planksRemoved: false,
      padlockUnlocked: false,
      masterUnlocked: false,
    },
    interactables: createInitialInteractables(),
    grannyPos: { ...GRANNY_SPAWN },
    grannyYaw: 0,
    grannyBehavior: 'PATROL',
    grannyTarget: { ...PATROL_WAYPOINTS[0] },
    grannyPatrolIndex: 0,
    grannyAlertTimer: 0,
    grannyStunTimer: 0,
    grannyAttackWindup: 0,
    grandpaPos: { ...GRANDPA_SPAWN },
    grandpaYaw: Math.PI,
    grandpaBehavior: 'PATROL',
    grandpaTarget: { ...GRANDPA_PATROL_WAYPOINTS[0] },
    grandpaPatrolIndex: 0,
    grandpaAlertTimer: 0,
    grandpaStunTimer: 0,
    grandpaAttackWindup: 0,
    spiderPos: { ...SPIDER_SPAWN },
    spiderYaw: Math.PI / 2,
    spiderPhase: 0,
    statusBanner: null,
    statusBannerTimer: 0,
  };
}

export function isExitFullyUnlocked(progress: ExitProgress): boolean {
  return (
    progress.planksRemoved &&
    progress.padlockUnlocked &&
    progress.masterUnlocked
  );
}

export function getExitCompletionCount(progress: ExitProgress): number {
  return (
    (progress.planksRemoved ? 1 : 0) +
    (progress.padlockUnlocked ? 1 : 0) +
    (progress.masterUnlocked ? 1 : 0)
  );
}

export function emitNoise(
  state: SimulationState,
  pos: Vec2,
  intensity: number,
): void {
  const cfg = DIFFICULTY_CONFIGS[state.difficulty];
  const effective = intensity * cfg.grannyHearingMultiplier;
  state.noiseLevel = Math.min(1, Math.max(state.noiseLevel, intensity));

  if (isGrannyActive(state.enemyPreset)) {
    const dist = Math.hypot(pos.x - state.grannyPos.x, pos.z - state.grannyPos.z);
    const hearingRadius = 6 + effective * 18;
    if (
      state.grannyBehavior !== 'STUNNED' &&
      state.grannyBehavior !== 'CHASE' &&
      dist <= hearingRadius
    ) {
      state.grannyBehavior = 'INVESTIGATE';
      state.grannyTarget = { x: pos.x, z: pos.z };
      state.grannyAlertTimer = 6.5;
      state.lastNoisePos = { x: pos.x, z: pos.z };
    }
  }

  // Grandpa is hard of hearing: only reacts to loud noises (>= 0.72) within 11m
  if (isGrandpaActive(state.enemyPreset) && intensity >= 0.72) {
    const grandpaDist = Math.hypot(pos.x - state.grandpaPos.x, pos.z - state.grandpaPos.z);
    if (
      state.grandpaBehavior !== 'STUNNED' &&
      state.grandpaBehavior !== 'CHASE' &&
      grandpaDist <= 11
    ) {
      state.grandpaBehavior = 'INVESTIGATE';
      state.grandpaTarget = { x: pos.x, z: pos.z };
      state.grandpaAlertTimer = 5.5;
      state.lastNoisePos = { x: pos.x, z: pos.z };
    }
  }
}

export interface InteractionResult {
  success: boolean;
  message: string;
  soundEvent?: 'pickup' | 'drawer' | 'smash' | 'unlock' | 'escape' | 'hide' | 'locked';
}

export function interactWithObject(
  state: SimulationState,
  interactableId: string,
): InteractionResult {
  if (state.playerHiding) {
    state.playerHiding = false;
    state.hidingSpotId = null;
    return {
      success: true,
      message: 'Stepped out of cover.',
      soundEvent: 'hide',
    };
  }

  const item = state.interactables.find((it) => it.id === interactableId);
  if (!item) {
    return { success: false, message: 'Nothing there.' };
  }

  if (item.kind === 'hiding') {
    state.playerHiding = true;
    state.hidingSpotId = item.id;
    state.playerCrouching = true;
    return {
      success: true,
      message: `Hiding inside ${item.label}. Press [E] to exit.`,
      soundEvent: 'hide',
    };
  }

  if (item.kind === 'item' && !item.collected && item.itemId) {
    const prevHeld = state.heldItem;
    item.collected = true;
    state.heldItem = item.itemId;
    if (prevHeld) {
      state.interactables.push({
        id: `dropped_${prevHeld}_${Math.round(state.elapsedSeconds * 100)}`,
        kind: 'item',
        label: getItemLabel(prevHeld),
        x: state.playerPos.x,
        z: state.playerPos.z,
        room: item.room,
        itemId: prevHeld,
        collected: false,
      });
      emitNoise(state, state.playerPos, 0.55);
    }
    return {
      success: true,
      message: `Picked up ${item.label}.`,
      soundEvent: 'pickup',
    };
  }

  if (item.kind === 'drawer') {
    if (!item.opened) {
      item.opened = true;
      emitNoise(state, { x: item.x, z: item.z }, 0.35);
      if (item.containedItem) {
        const revealed = item.containedItem;
        item.containedItem = undefined;
        state.interactables.push({
          id: `revealed_${revealed}_${item.id}`,
          kind: 'item',
          label: getItemLabel(revealed),
          x: item.x,
          z: item.z + 0.55,
          room: item.room,
          itemId: revealed,
          collected: false,
        });
        return {
          success: true,
          message: `Opened ${item.label} — found a ${getItemLabel(revealed)}!`,
          soundEvent: 'drawer',
        };
      }
      return {
        success: true,
        message: `${item.label} is empty.`,
        soundEvent: 'drawer',
      };
    }
    return { success: false, message: 'Already searched.' };
  }

  if (item.kind === 'exit_door') {
    const p = state.exitProgress;
    if (!p.planksRemoved) {
      if (state.heldItem === 'hammer') {
        p.planksRemoved = true;
        emitNoise(state, { x: item.x, z: item.z }, 0.9);
        return {
          success: true,
          message: 'Smashed the wooden planks! Now unlock the padlock.',
          soundEvent: 'smash',
        };
      }
      return {
        success: false,
        message: 'Barred by heavy planks. Needs the Rusty Hammer.',
        soundEvent: 'locked',
      };
    }

    if (!p.padlockUnlocked) {
      if (state.heldItem === 'padlock_key') {
        p.padlockUnlocked = true;
        state.heldItem = null;
        emitNoise(state, { x: item.x, z: item.z }, 0.45);
        return {
          success: true,
          message: 'Iron padlock unlocked! Needs the Master Key.',
          soundEvent: 'unlock',
        };
      }
      return {
        success: false,
        message: 'Sealed with an iron padlock. Needs the Padlock Key.',
        soundEvent: 'locked',
      };
    }

    if (!p.masterUnlocked) {
      if (state.heldItem === 'master_key') {
        p.masterUnlocked = true;
        state.heldItem = null;
        state.phase = 'victory';
        return {
          success: true,
          message: 'You unlocked the front door and escaped!',
          soundEvent: 'escape',
        };
      }
      return {
        success: false,
        message: 'Deadbolt is locked. Find the Master Key in the Library.',
        soundEvent: 'locked',
      };
    }

    state.phase = 'victory';
    return {
      success: true,
      message: 'Escaped the Manor!',
      soundEvent: 'escape',
    };
  }

  return { success: false, message: 'Cannot interact.' };
}

export interface ThrowOutcome {
  thrown: boolean;
  pepperStunned: boolean;
}

export function dropOrThrowHeldItem(state: SimulationState): ThrowOutcome {
  if (!state.heldItem || state.playerHiding) {
    return { thrown: false, pepperStunned: false };
  }
  const dropped = state.heldItem;
  state.heldItem = null;

  const forwardX = -Math.sin(state.playerYaw);
  const forwardZ = -Math.cos(state.playerYaw);
  const throwDist = dropped === 'stun_pepper' ? 1.5 : 1.1;
  const target = resolveCircleWallCollision(
    state.playerPos.x + forwardX * throwDist,
    state.playerPos.z + forwardZ * throwDist,
    0.35,
  );

  if (dropped === 'stun_pepper') {
    const stunRadius = 4.5;
    let stunnedGranny = false;
    let stunnedGrandpa = false;

    if (isGrannyActive(state.enemyPreset)) {
      const dTarget = Math.hypot(target.x - state.grannyPos.x, target.z - state.grannyPos.z);
      const dPlayer = Math.hypot(state.playerPos.x - state.grannyPos.x, state.playerPos.z - state.grannyPos.z);
      if (Math.min(dTarget, dPlayer) <= stunRadius) {
        state.grannyStunTimer = 8.0;
        state.grannyBehavior = 'STUNNED';
        state.grannyAttackWindup = 0;
        stunnedGranny = true;
      }
    }

    if (isGrandpaActive(state.enemyPreset)) {
      const dTarget = Math.hypot(target.x - state.grandpaPos.x, target.z - state.grandpaPos.z);
      const dPlayer = Math.hypot(state.playerPos.x - state.grandpaPos.x, state.playerPos.z - state.grandpaPos.z);
      if (Math.min(dTarget, dPlayer) <= stunRadius) {
        state.grandpaStunTimer = 8.0;
        state.grandpaBehavior = 'STUNNED';
        state.grandpaAttackWindup = 0;
        stunnedGrandpa = true;
      }
    }

    emitNoise(state, target, 0.65);

    if (stunnedGranny && stunnedGrandpa) {
      state.statusBanner = 'Pepper cloud stunned Granny & Grandpa for 8s!';
    } else if (stunnedGranny) {
      state.statusBanner = 'Pepper cloud stunned Granny for 8s!';
    } else if (stunnedGrandpa) {
      state.statusBanner = 'Pepper cloud stunned Grandpa for 8s!';
    } else {
      state.statusBanner = 'Pepper jar shattered! Nobody was close enough.';
    }
    state.statusBannerTimer = 3.0;
    return { thrown: true, pepperStunned: stunnedGranny || stunnedGrandpa };
  }

  state.interactables.push({
    id: `dropped_${dropped}_${Math.round(state.elapsedSeconds * 100)}`,
    kind: 'item',
    label: getItemLabel(dropped),
    x: target.x,
    z: target.z,
    room: 'hallway',
    itemId: dropped,
    collected: false,
  });

  emitNoise(state, target, dropped === 'vase' ? 1.0 : 0.78);
  state.statusBanner =
    state.enemyPreset === 'grandpa'
      ? 'Loud crash! Grandpa might have heard that...'
      : 'Loud crash! Granny heard that...';
  state.statusBannerTimer = 2.4;
  return { thrown: true, pepperStunned: false };
}

export function triggerPlayerCaught(
  state: SimulationState,
  catcher: 'granny' | 'grandpa' = 'granny',
): void {
  if (state.phase !== 'playing') return;
  state.phase = 'caught';
  state.caughtBy = catcher;
  state.caughtTimer = 1.1;
  state.grannyAttackWindup = 0;
  state.grandpaAttackWindup = 0;
  state.playerHiding = false;
  state.hidingSpotId = null;
}

export function advanceAfterCaught(state: SimulationState): void {
  if (state.day >= state.maxDays) {
    state.phase = 'gameover';
    return;
  }
  state.day += 1;
  state.phase = 'playing';
  state.caughtBy = null;
  state.playerPos = { ...PLAYER_SPAWN };
  state.playerYaw = -Math.PI / 2;
  state.playerCrouching = false;
  state.playerHiding = false;
  state.hidingSpotId = null;
  state.grannyPos = { ...GRANNY_SPAWN };
  state.grannyYaw = 0;
  state.grannyBehavior = 'PATROL';
  state.grannyPatrolIndex = 0;
  state.grannyTarget = { ...PATROL_WAYPOINTS[0] };
  state.grannyAlertTimer = 0;
  state.grannyStunTimer = 0;
  state.grannyAttackWindup = 0;
  state.grandpaPos = { ...GRANDPA_SPAWN };
  state.grandpaYaw = Math.PI;
  state.grandpaBehavior = 'PATROL';
  state.grandpaPatrolIndex = 0;
  state.grandpaTarget = { ...GRANDPA_PATROL_WAYPOINTS[0] };
  state.grandpaAlertTimer = 0;
  state.grandpaStunTimer = 0;
  state.grandpaAttackWindup = 0;
  state.noiseLevel = 0;
  state.statusBanner = `Day ${state.day} — Wake up quietly...`;
  state.statusBannerTimer = 3.2;
}

export interface StepInput {
  moveForward: number; // -1..1
  moveRight: number;   // -1..1
  crouch: boolean;
}

export interface StepEvents {
  footstep: boolean;
  caughtNow: boolean;
  grannyStep: boolean;
  grandpaStep: boolean;
  grannySpotted: boolean;
  grandpaSpotted: boolean;
}

function stepElderAi(
  state: SimulationState,
  who: 'granny' | 'grandpa',
  dt: number,
): { stepSound: boolean; spottedNow: boolean; caughtNow: boolean } {
  const cfg = DIFFICULTY_CONFIGS[state.difficulty];
  const isGranny = who === 'granny';
  const pos = isGranny ? state.grannyPos : state.grandpaPos;
  let yaw = isGranny ? state.grannyYaw : state.grandpaYaw;
  let behavior = isGranny ? state.grannyBehavior : state.grandpaBehavior;
  let target = isGranny ? state.grannyTarget : state.grandpaTarget;
  let patrolIdx = isGranny ? state.grannyPatrolIndex : state.grandpaPatrolIndex;
  let alertTimer = isGranny ? state.grannyAlertTimer : state.grandpaAlertTimer;
  let stunTimer = isGranny ? state.grannyStunTimer : state.grandpaStunTimer;
  let windup = isGranny ? state.grannyAttackWindup : state.grandpaAttackWindup;
  const waypoints = isGranny ? PATROL_WAYPOINTS : GRANDPA_PATROL_WAYPOINTS;

  const baseSight = isGranny ? cfg.grannySightRange : cfg.grannySightRange * 1.15;
  const sightRange = state.playerCrouching ? baseSight * 0.72 : baseSight;
  const patrolSpeed = isGranny ? cfg.grannyPatrolSpeed : cfg.grannyPatrolSpeed * 0.92;
  const chaseSpeed = isGranny ? cfg.grannyChaseSpeed : cfg.grannyChaseSpeed * 0.94;

  const distToPlayer = Math.hypot(state.playerPos.x - pos.x, state.playerPos.z - pos.z);
  const canSeePlayer =
    !state.playerHiding && hasLineOfSight(pos, state.playerPos, sightRange);

  let spottedNow = false;
  let stepSound = false;
  let caughtNow = false;

  if (stunTimer > 0) {
    stunTimer = Math.max(0, stunTimer - dt);
    behavior = 'STUNNED';
    if (stunTimer === 0) {
      behavior = 'PATROL';
    }
  } else if (canSeePlayer) {
    if (behavior !== 'CHASE') {
      spottedNow = true;
    }
    behavior = 'CHASE';
    target = { ...state.playerPos };
    alertTimer = isGranny ? 4.5 : 5.0;
  } else if (behavior === 'CHASE') {
    alertTimer -= dt;
    if (alertTimer <= 0 || state.playerHiding) {
      behavior = 'INVESTIGATE';
      alertTimer = 4.0;
    }
  } else if (behavior === 'INVESTIGATE') {
    alertTimer -= dt;
    const distToNoise = Math.hypot(target.x - pos.x, target.z - pos.z);
    if (alertTimer <= 0 || distToNoise < 0.75) {
      behavior = 'PATROL';
      target = { ...waypoints[patrolIdx] };
    }
  }

  if (behavior !== 'STUNNED') {
    const moveTarget =
      behavior === 'CHASE' && canSeePlayer
        ? state.playerPos
        : findNextPathPoint(pos, target);

    const dx = moveTarget.x - pos.x;
    const dz = moveTarget.z - pos.z;
    const dist = Math.hypot(dx, dz);

    if (dist > 0.08) {
      const speed =
        behavior === 'CHASE'
          ? chaseSpeed
          : behavior === 'INVESTIGATE'
          ? patrolSpeed * 1.18
          : patrolSpeed;

      const stepDist = Math.min(dist, speed * dt);
      const next = resolveCircleWallCollision(
        pos.x + (dx / dist) * stepDist,
        pos.z + (dz / dist) * stepDist,
        0.38,
      );
      pos.x = next.x;
      pos.z = next.z;

      const targetYaw = Math.atan2(dx, dz);
      const diff = Math.atan2(Math.sin(targetYaw - yaw), Math.cos(targetYaw - yaw));
      yaw += diff * Math.min(1, dt * 8);

      const rate = behavior === 'CHASE' ? (isGranny ? 2.8 : 2.5) : isGranny ? 1.7 : 1.5;
      const gPrev = Math.floor((state.elapsedSeconds - dt) * rate);
      const gCurr = Math.floor(state.elapsedSeconds * rate);
      if (gCurr > gPrev) stepSound = true;
    } else if (behavior === 'PATROL') {
      patrolIdx = (patrolIdx + 1) % waypoints.length;
      target = { ...waypoints[patrolIdx] };
    }

    if (!state.playerHiding && distToPlayer < 1.35 && state.phase === 'playing') {
      windup += dt;
      if (windup >= 0.28) {
        triggerPlayerCaught(state, who);
        caughtNow = true;
      }
    } else {
      windup = Math.max(0, windup - dt * 2);
    }
  }

  if (isGranny) {
    state.grannyYaw = yaw;
    state.grannyBehavior = behavior;
    state.grannyTarget = target;
    state.grannyPatrolIndex = patrolIdx;
    state.grannyAlertTimer = alertTimer;
    state.grannyStunTimer = stunTimer;
    state.grannyAttackWindup = windup;
  } else {
    state.grandpaYaw = yaw;
    state.grandpaBehavior = behavior;
    state.grandpaTarget = target;
    state.grandpaPatrolIndex = patrolIdx;
    state.grandpaAlertTimer = alertTimer;
    state.grandpaStunTimer = stunTimer;
    state.grandpaAttackWindup = windup;
  }

  return { stepSound, spottedNow, caughtNow };
}

export function stepSimulation(
  state: SimulationState,
  input: StepInput,
  rawDt: number,
): StepEvents {
  const dt = Math.min(Math.max(rawDt, 0), 0.05);
  let footstep = false;
  let caughtNow = false;
  let grannyStep = false;
  let grandpaStep = false;
  let grannySpotted = false;
  let grandpaSpotted = false;

  if (state.statusBannerTimer > 0) {
    state.statusBannerTimer = Math.max(0, state.statusBannerTimer - dt);
    if (state.statusBannerTimer === 0) state.statusBanner = null;
  }

  if (state.phase === 'caught') {
    state.caughtTimer -= dt;
    if (state.caughtTimer <= 0) {
      advanceAfterCaught(state);
    }
    return { footstep, caughtNow, grannyStep, grandpaStep, grannySpotted, grandpaSpotted };
  }

  if (state.phase !== 'playing') {
    return { footstep, caughtNow, grannyStep, grandpaStep, grannySpotted, grandpaSpotted };
  }

  state.elapsedSeconds += dt;
  state.noiseLevel = Math.max(0, state.noiseLevel - dt * 0.45);
  state.playerCrouching = state.playerHiding || input.crouch;

  // 1. Player Movement
  if (!state.playerHiding && (input.moveForward !== 0 || input.moveRight !== 0)) {
    const len = Math.hypot(input.moveForward, input.moveRight);
    const nf = input.moveForward / len;
    const nr = input.moveRight / len;
    const speed = state.playerCrouching ? 2.15 : 3.95;

    const sinY = Math.sin(state.playerYaw);
    const cosY = Math.cos(state.playerYaw);
    const vx = (-sinY * nf + cosY * nr) * speed * dt;
    const vz = (-cosY * nf - sinY * nr) * speed * dt;

    const next = resolveCircleWallCollision(
      state.playerPos.x + vx,
      state.playerPos.z + vz,
      0.34,
    );
    const moved = Math.hypot(next.x - state.playerPos.x, next.z - state.playerPos.z);
    state.playerPos.x = next.x;
    state.playerPos.z = next.z;

    if (moved > 0.005) {
      const prevBeat = Math.floor((state.elapsedSeconds - dt) * (state.playerCrouching ? 1.6 : 2.5));
      const currBeat = Math.floor(state.elapsedSeconds * (state.playerCrouching ? 1.6 : 2.5));
      if (currBeat > prevBeat) {
        footstep = true;
        emitNoise(state, state.playerPos, state.playerCrouching ? 0.14 : 0.42);
      }
    }
  }

  // 2. Granny & Grandpa AI
  if (isGrannyActive(state.enemyPreset)) {
    const res = stepElderAi(state, 'granny', dt);
    grannyStep = res.stepSound;
    grannySpotted = res.spottedNow;
    if (res.caughtNow) caughtNow = true;
  }

  if (state.phase === 'playing' && isGrandpaActive(state.enemyPreset)) {
    const res = stepElderAi(state, 'grandpa', dt);
    grandpaStep = res.stepSound;
    grandpaSpotted = res.spottedNow;
    if (res.caughtNow) caughtNow = true;
  }

  // 3. Spider Patrol Hazard (Cellar Wing)
  const cfg = DIFFICULTY_CONFIGS[state.difficulty];
  if (cfg.spiderActive) {
    state.spiderPhase += dt * 1.1;
    const center = SPIDER_SPAWN;
    const targetX = center.x + Math.cos(state.spiderPhase) * 2.4;
    const targetZ = center.z + Math.sin(state.spiderPhase * 1.3) * 1.6;
    const resolved = resolveCircleWallCollision(targetX, targetZ, 0.45);
    const sdx = resolved.x - state.spiderPos.x;
    const sdz = resolved.z - state.spiderPos.z;
    if (Math.hypot(sdx, sdz) > 0.001) {
      state.spiderYaw = Math.atan2(sdx, sdz);
    }
    state.spiderPos.x = resolved.x;
    state.spiderPos.z = resolved.z;

    if (!state.playerHiding) {
      const spiderDist = Math.hypot(
        state.playerPos.x - state.spiderPos.x,
        state.playerPos.z - state.spiderPos.z,
      );
      if (spiderDist < 0.95) {
        emitNoise(state, state.playerPos, 1.0);
        state.statusBanner = 'Spider ambush! The house heard your scream!';
        state.statusBannerTimer = 2.6;
      }
    }
  }

  return {
    footstep,
    caughtNow,
    grannyStep,
    grandpaStep,
    grannySpotted,
    grandpaSpotted,
  };
}
