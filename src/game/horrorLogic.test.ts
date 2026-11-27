import test from 'node:test';
import assert from 'node:assert/strict';
import {
  advanceAfterCaught,
  createSimulationState,
  dropOrThrowHeldItem,
  emitNoise,
  getExitCompletionCount,
  interactWithObject,
  isExitFullyUnlocked,
  stepSimulation,
  triggerPlayerCaught,
} from './horrorLogic';
import {
  PLAYER_SPAWN,
  findNextPathPoint,
  gridToWorld,
  hasLineOfSight,
  isWalkableCell,
  resolveCircleWallCollision,
  worldToGrid,
} from './mansionMap';

test('player spawns on walkable tile with unobstructed forward corridor sightline', () => {
  const spawnGrid = worldToGrid(PLAYER_SPAWN.x, PLAYER_SPAWN.z);
  assert.equal(isWalkableCell(spawnGrid.col, spawnGrid.row), true);

  const ahead = { x: PLAYER_SPAWN.x + 4.0, z: PLAYER_SPAWN.z };
  assert.equal(hasLineOfSight(PLAYER_SPAWN, ahead, 10), true);
});

test('BFS pathfinding connects Granny spawn to player bedroom', () => {
  const state = createSimulationState('normal', 'playing');
  const next = findNextPathPoint(state.grannyPos, state.playerPos);
  const g = worldToGrid(next.x, next.z);
  assert.equal(isWalkableCell(g.col, g.row), true);
  assert.ok(next.z <= state.grannyPos.z);
});

test('circle wall collision pushes player out of solid walls', () => {
  const wallCenter = gridToWorld(0, 0);
  const resolved = resolveCircleWallCollision(wallCenter.x + 0.8, wallCenter.z + 1.1, 0.35);
  const distFromEdgeX = resolved.x - (wallCenter.x + 1.0);
  const distFromEdgeZ = resolved.z - (wallCenter.z + 1.0);
  assert.ok(distFromEdgeX >= -0.001 || distFromEdgeZ >= -0.001);
});

test('noise emission alerts Granny easily while Grandpa is hard of hearing', () => {
  const state = createSimulationState('normal', 'playing', 'both');
  assert.equal(state.grannyBehavior, 'PATROL');
  assert.equal(state.grandpaBehavior, 'PATROL');

  // Quiet-moderate noise near both: Granny investigates, Grandpa ignores (< 0.72)
  emitNoise(state, { x: state.grannyPos.x + 3, z: state.grannyPos.z }, 0.5);
  assert.equal(state.grannyBehavior, 'INVESTIGATE');
  assert.equal(state.grandpaBehavior, 'PATROL');

  // Very loud noise right next to Grandpa alerts him
  emitNoise(state, { x: state.grandpaPos.x + 2, z: state.grandpaPos.z }, 0.95);
  assert.equal(state.grandpaBehavior, 'INVESTIGATE');
});

test('Grandpa spots player via line of sight and catches with caughtBy=grandpa', () => {
  const state = createSimulationState('normal', 'playing', 'grandpa');
  state.grandpaPos = { x: state.playerPos.x + 1.0, z: state.playerPos.z };
  for (let i = 0; i < 10; i++) {
    stepSimulation(state, { moveForward: 0, moveRight: 0, crouch: false }, 0.05);
  }
  assert.equal(state.phase, 'caught');
  assert.equal(state.caughtBy, 'grandpa');
});

test('enemyPreset=granny keeps Grandpa inactive even at point-blank range', () => {
  const state = createSimulationState('normal', 'playing', 'granny');
  state.grandpaPos = { x: state.playerPos.x + 0.5, z: state.playerPos.z };
  for (let i = 0; i < 10; i++) {
    stepSimulation(state, { moveForward: 0, moveRight: 0, crouch: false }, 0.05);
  }
  assert.equal(state.phase, 'playing');
  assert.equal(state.grandpaBehavior, 'PATROL');
});

test('hiding in wardrobe conceals player from Granny line-of-sight chase', () => {
  const state = createSimulationState('normal', 'playing', 'granny');
  state.grannyPos = { x: state.playerPos.x + 2, z: state.playerPos.z };
  stepSimulation(state, { moveForward: 0, moveRight: 0, crouch: false }, 0.016);
  assert.equal(state.grannyBehavior, 'CHASE');

  const hideRes = interactWithObject(state, 'hide_bedroom');
  assert.equal(hideRes.success, true);
  assert.equal(state.playerHiding, true);

  for (let i = 0; i < 100; i++) {
    stepSimulation(state, { moveForward: 0, moveRight: 0, crouch: false }, 0.05);
  }
  assert.notEqual(state.grannyBehavior, 'CHASE');
});

test('throwing stun_pepper stuns nearby Granny & Grandpa for 8 seconds', () => {
  const state = createSimulationState('normal', 'playing', 'both');
  interactWithObject(state, 'item_pepper_kitchen');
  assert.equal(state.heldItem, 'stun_pepper');

  state.grannyPos = { x: state.playerPos.x + 2.0, z: state.playerPos.z };
  state.grandpaPos = { x: state.playerPos.x + 1.5, z: state.playerPos.z + 1.0 };

  const res = dropOrThrowHeldItem(state);
  assert.equal(res.thrown, true);
  assert.equal(res.pepperStunned, true);
  assert.equal(state.heldItem, null);
  assert.equal(state.grannyBehavior, 'STUNNED');
  assert.equal(state.grandpaBehavior, 'STUNNED');
  assert.ok(state.grannyStunTimer >= 7.9);
  assert.ok(state.grandpaStunTimer >= 7.9);
});

test('3-step front exit unlock requires hammer -> padlock key -> master key', () => {
  const state = createSimulationState('normal', 'playing');
  assert.equal(getExitCompletionCount(state.exitProgress), 0);

  const lockedRes = interactWithObject(state, 'front_exit_door');
  assert.equal(lockedRes.success, false);

  interactWithObject(state, 'item_hammer');
  assert.equal(state.heldItem, 'hammer');
  const plankRes = interactWithObject(state, 'front_exit_door');
  assert.equal(plankRes.success, true);
  assert.equal(state.exitProgress.planksRemoved, true);

  interactWithObject(state, 'item_padlock_key');
  const padRes = interactWithObject(state, 'front_exit_door');
  assert.equal(padRes.success, true);
  assert.equal(state.exitProgress.padlockUnlocked, true);

  const drawerRes = interactWithObject(state, 'drawer_library');
  assert.equal(drawerRes.success, true);
  const revealed = state.interactables.find((it) => it.itemId === 'master_key');
  assert.ok(revealed);
  interactWithObject(state, revealed.id);
  const escapeRes = interactWithObject(state, 'front_exit_door');
  assert.equal(escapeRes.success, true);
  assert.equal(isExitFullyUnlocked(state.exitProgress), true);
  assert.equal(state.phase, 'victory');
});

test('dropping held vase emits noise distraction and clears held slot', () => {
  const state = createSimulationState('normal', 'playing');
  interactWithObject(state, 'item_vase_bedroom');
  assert.equal(state.heldItem, 'vase');
  const res = dropOrThrowHeldItem(state);
  assert.equal(res.thrown, true);
  assert.equal(state.heldItem, null);
  assert.ok(state.noiseLevel >= 0.9);
});

test('5-day survival loop advances days 1..5 and triggers gameover after Day 5', () => {
  const state = createSimulationState('normal', 'playing');
  for (let d = 1; d < 5; d++) {
    assert.equal(state.day, d);
    triggerPlayerCaught(state, 'granny');
    assert.equal(state.phase, 'caught');
    advanceAfterCaught(state);
    assert.equal(state.phase, 'playing');
    assert.equal(state.day, d + 1);
  }
  assert.equal(state.day, 5);
  triggerPlayerCaught(state, 'grandpa');
  advanceAfterCaught(state);
  assert.equal(state.phase, 'gameover');
});
