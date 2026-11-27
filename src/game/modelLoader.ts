import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import type { GrannyBehavior } from './types';

export interface ElderRig {
  root: THREE.Group;
  bones: {
    hips?: THREE.Object3D;
    torso?: THREE.Object3D;
    chest?: THREE.Object3D;
    neck?: THREE.Object3D;
    head?: THREE.Object3D;
    upperArmL?: THREE.Object3D;
    lowerArmL?: THREE.Object3D;
    upperArmR?: THREE.Object3D;
    lowerArmR?: THREE.Object3D;
    handR?: THREE.Object3D;
    upperLegL?: THREE.Object3D;
    lowerLegL?: THREE.Object3D;
    upperLegR?: THREE.Object3D;
    lowerLegR?: THREE.Object3D;
  };
  restQuats: Record<string, THREE.Quaternion>;
  eyeGlow: THREE.PointLight;
  isLoadedGlb: boolean;
}

export type GrannyRig = ElderRig;

const _animEuler = new THREE.Euler(0, 0, 0, 'XYZ');
const _animQuat = new THREE.Quaternion();

export interface SpiderRig {
  root: THREE.Group;
  mixer: THREE.AnimationMixer | null;
  walkAction: THREE.AnimationAction | null;
  attackAction: THREE.AnimationAction | null;
  isLoadedGlb: boolean;
}

export interface LoadedModels {
  granny: ElderRig;
  grandpa: ElderRig;
  spider: SpiderRig;
  keyTemplate: THREE.Group;
  padlockTemplate: THREE.Group;
  hammerTemplate: THREE.Group;
  pepperTemplate: THREE.Group;
  skullTemplate: THREE.Group;
  bedTemplate: THREE.Group;
  bookshelfTemplate: THREE.Group;
  fireplaceTemplate: THREE.Group;
  drawerTemplate: THREE.Group;
  candelabrumTemplate: THREE.Group;
  loadedCount: number;
}

function normalizeModelToHeight(
  obj: THREE.Object3D,
  targetHeight: number,
  enableShadows: boolean,
): THREE.Group {
  const wrapper = new THREE.Group();
  obj.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(obj);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);

  const scale = size.y > 0.0001 ? targetHeight / size.y : 1;
  obj.scale.multiplyScalar(scale);
  obj.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);

  obj.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      const m = child as THREE.Mesh;
      m.castShadow = enableShadows;
      m.receiveShadow = enableShadows;
    }
  });

  wrapper.add(obj);
  return wrapper;
}

async function safeLoadGlb(
  loader: GLTFLoader,
  url: string,
): Promise<{ scene: THREE.Group; animations: THREE.AnimationClip[] } | null> {
  try {
    const gltf = await loader.loadAsync(url);
    return { scene: gltf.scene, animations: gltf.animations || [] };
  } catch {
    return null;
  }
}

function createPepperJarTemplate(): THREE.Group {
  const g = new THREE.Group();
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xa83226,
    roughness: 0.35,
    metalness: 0.12,
  });
  const bandMat = new THREE.MeshStandardMaterial({
    color: 0xe3b868,
    roughness: 0.55,
    metalness: 0.25,
  });
  const corkMat = new THREE.MeshStandardMaterial({
    color: 0x6b4728,
    roughness: 0.85,
  });

  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.26, 12), glassMat);
  body.position.y = 0.13;
  const label = new THREE.Mesh(new THREE.CylinderGeometry(0.114, 0.116, 0.1, 12), bandMat);
  label.position.y = 0.13;
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 0.06, 12), glassMat);
  neck.position.y = 0.28;
  const cork = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.062, 0.065, 10), corkMat);
  cork.position.y = 0.33;

  g.add(body, label, neck, cork);
  return g;
}

function createWalkingCane(): THREE.Group {
  const g = new THREE.Group();
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x3b2416, roughness: 0.72, metalness: 0.08 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xc59a3e, roughness: 0.35, metalness: 0.8 });

  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.015, 0.92, 8), woodMat);
  shaft.position.y = -0.38;
  const ferrule = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.014, 0.08, 8), brassMat);
  ferrule.position.y = -0.82;
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.065, 0.02, 8, 12, Math.PI), brassMat);
  handle.position.set(0.065, 0.08, 0);

  g.add(shaft, ferrule, handle);
  return g;
}

function createProceduralFallbackProp(kind: string): THREE.Group {
  const g = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0x8b6b4c, roughness: 0.7, metalness: 0.2 });
  const accent = new THREE.MeshStandardMaterial({ color: 0xd9a441, roughness: 0.3, metalness: 0.8 });

  if (kind === 'key') {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.02, 8, 16), accent);
    ring.position.y = 0.08;
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.22, 8), accent);
    shaft.rotation.z = Math.PI / 2;
    shaft.position.set(0.15, 0.08, 0);
    const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.05, 0.02), accent);
    tooth.position.set(0.22, 0.05, 0);
    g.add(ring, shaft, tooth);
  } else {
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 0.4), mat);
    base.position.y = 0.2;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 0.2, 8), accent);
    cap.position.y = 0.5;
    const trim = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.02, 8, 16), accent);
    trim.position.y = 0.4;
    trim.rotation.x = Math.PI / 2;
    g.add(base, cap, trim);
  }
  return g;
}

function createProceduralElderFallback(role: 'granny' | 'grandpa'): ElderRig {
  const root = new THREE.Group();
  const outfitColor = role === 'granny' ? 0x2f2529 : 0x3b3127;
  const eyeColor = role === 'granny' ? 0xff2b1f : 0xffb347;
  const dressMat = new THREE.MeshStandardMaterial({ color: outfitColor, roughness: 0.85 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xb7a99a, roughness: 0.7 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x9aa0a6, roughness: 0.9 });

  const hips = new THREE.Group();
  hips.position.y = 0.85;
  const legs = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.32, 0.85, 10), dressMat);
  legs.position.y = -0.4;
  hips.add(legs);

  const torso = new THREE.Group();
  torso.position.y = 0.12;
  const bodice = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.22, 0.5, 10), dressMat);
  bodice.position.y = 0.25;
  torso.add(bodice);

  const head = new THREE.Group();
  head.position.y = 0.58;
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 10), skinMat);
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), hairMat);
  hair.position.set(0, role === 'granny' ? 0.06 : 0.1, role === 'granny' ? -0.14 : 0);
  head.add(skull, hair);
  torso.add(head);

  const eyeGlow = new THREE.PointLight(eyeColor, 0.85, 4.0);
  eyeGlow.position.set(0, 0.02, 0.2);
  head.add(eyeGlow);

  hips.add(torso);
  root.add(hips);
  return { root, bones: { hips, torso, head }, restQuats: {}, eyeGlow, isLoadedGlb: false };
}

function buildElderRigFromGlb(
  model: THREE.Group,
  role: 'granny' | 'grandpa',
  targetH: number,
  enableShadows: boolean,
  heldProp: THREE.Object3D,
): ElderRig {
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model);
  const size = new THREE.Vector3();
  box.getSize(size);
  const scale = size.y > 0.001 ? targetH / size.y : 1;
  model.scale.multiplyScalar(scale);

  model.updateMatrixWorld(true);
  const scaledBox = new THREE.Box3().setFromObject(model);
  model.position.y -= scaledBox.min.y;

  const tintHex = role === 'granny' ? 0x8a8286 : 0x7f756d;
  model.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      const mesh = child as THREE.Mesh;
      mesh.castShadow = enableShadows;
      mesh.receiveShadow = enableShadows;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      mats.forEach((m) => {
        if (m && (m as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
          const sm = m as THREE.MeshStandardMaterial;
          sm.roughness = Math.max(0.62, sm.roughness);
          sm.color.multiply(new THREE.Color(tintHex));
        }
      });
    }
  });

  const findBone = (targetName: string): THREE.Object3D | undefined => {
    const norm = targetName.replace(/[._]/g, '').toLowerCase();
    let found: THREE.Object3D | undefined;
    model.traverse((obj) => {
      if (!found && obj.name.replace(/[._]/g, '').toLowerCase() === norm) {
        found = obj;
      }
    });
    return found;
  };

  const bones: ElderRig['bones'] = {
    hips: findBone('Hips'),
    torso: findBone('Torso'),
    chest: findBone('Chest'),
    neck: findBone('Neck'),
    head: findBone('Head'),
    upperArmL: findBone('UpperArm.L'),
    lowerArmL: findBone('LowerArm.L'),
    upperArmR: findBone('UpperArm.R'),
    lowerArmR: findBone('LowerArm.R'),
    handR: findBone('Hand.R'),
    upperLegL: findBone('UpperLeg.L'),
    lowerLegL: findBone('LowerLeg.L'),
    upperLegR: findBone('UpperLeg.R'),
    lowerLegR: findBone('LowerLeg.R'),
  };

  const restQuats: Record<string, THREE.Quaternion> = {};
  (Object.keys(bones) as (keyof ElderRig['bones'])[]).forEach((k) => {
    const b = bones[k];
    if (b) restQuats[k] = b.quaternion.clone();
  });

  const eyeHex = role === 'granny' ? 0xff2d1b : 0xffa838;
  const eyeGlow = new THREE.PointLight(eyeHex, 0.8, 3.8, 1.8);
  if (bones.head) {
    const eyeMat = new THREE.MeshBasicMaterial({ color: role === 'granny' ? 0xff3b24 : 0xffb84d });
    const eyeGeo = new THREE.SphereGeometry(0.022 / scale, 8, 8);
    const eyeL = new THREE.Mesh(eyeGeo, eyeMat);
    const eyeR = new THREE.Mesh(eyeGeo, eyeMat);
    eyeL.position.set(0.055 / scale, 0.06 / scale, 0.11 / scale);
    eyeR.position.set(-0.055 / scale, 0.06 / scale, 0.11 / scale);
    eyeGlow.position.set(0, 0.06 / scale, 0.25 / scale);
    bones.head.add(eyeL, eyeR, eyeGlow);
  }

  if (bones.handR) {
    const prop = heldProp.clone();
    prop.scale.setScalar((role === 'granny' ? 1.15 : 1.0) / scale);
    if (role === 'granny') {
      prop.rotation.set(Math.PI / 2, 0, Math.PI / 4);
      prop.position.set(0, 0.08 / scale, 0.06 / scale);
    } else {
      prop.rotation.set(0.25, 0, -0.2);
      prop.position.set(0, 0.04 / scale, 0.04 / scale);
    }
    bones.handR.add(prop);
  }

  const root = new THREE.Group();
  root.add(model);
  return { root, bones, restQuats, eyeGlow, isLoadedGlb: true };
}

export async function loadHorrorModels(enableShadows: boolean): Promise<LoadedModels> {
  const loader = new GLTFLoader();

  const [
    grannyGltf,
    grandpaGltf,
    spiderGltf,
    keyGltf,
    padlockGltf,
    hammerGltf,
    skullGltf,
    bedGltf,
    bookshelfGltf,
    fireplaceGltf,
    drawerGltf,
    candelabrumGltf,
  ] = await Promise.all([
    safeLoadGlb(loader, '/models/granny_witch.glb'),
    safeLoadGlb(loader, '/models/grandpa.glb'),
    safeLoadGlb(loader, '/models/spider.glb'),
    safeLoadGlb(loader, '/models/key.glb'),
    safeLoadGlb(loader, '/models/padlock.glb'),
    safeLoadGlb(loader, '/models/hammer.glb'),
    safeLoadGlb(loader, '/models/skull.glb'),
    safeLoadGlb(loader, '/models/bed.glb'),
    safeLoadGlb(loader, '/models/bookshelf.glb'),
    safeLoadGlb(loader, '/models/fireplace.glb'),
    safeLoadGlb(loader, '/models/drawer.glb'),
    safeLoadGlb(loader, '/models/candelabrum.glb'),
  ]);

  let loadedCount = 0;
  [
    grannyGltf,
    grandpaGltf,
    spiderGltf,
    keyGltf,
    padlockGltf,
    hammerGltf,
    skullGltf,
    bedGltf,
    bookshelfGltf,
    fireplaceGltf,
    drawerGltf,
    candelabrumGltf,
  ].forEach((v) => {
    if (v) loadedCount++;
  });

  const hammerTemplate = hammerGltf
    ? normalizeModelToHeight(hammerGltf.scene, 0.55, enableShadows)
    : createProceduralFallbackProp('hammer');

  const caneTemplate = createWalkingCane();

  const granny = grannyGltf
    ? buildElderRigFromGlb(grannyGltf.scene, 'granny', 1.72, enableShadows, hammerTemplate)
    : createProceduralElderFallback('granny');

  const grandpa = grandpaGltf
    ? buildElderRigFromGlb(grandpaGltf.scene, 'grandpa', 1.8, enableShadows, caneTemplate)
    : createProceduralElderFallback('grandpa');

  // Build Spider Rig
  let spider: SpiderRig;
  if (spiderGltf) {
    const sRoot = normalizeModelToHeight(spiderGltf.scene, 0.72, enableShadows);
    const mixer = new THREE.AnimationMixer(spiderGltf.scene);
    const walkClip =
      THREE.AnimationClip.findByName(spiderGltf.animations, 'SpiderArmature|Spider_Walk') ||
      spiderGltf.animations[0];
    const attackClip = THREE.AnimationClip.findByName(
      spiderGltf.animations,
      'SpiderArmature|Spider_Attack',
    );
    const walkAction = walkClip ? mixer.clipAction(walkClip) : null;
    const attackAction = attackClip ? mixer.clipAction(attackClip) : null;
    walkAction?.play();
    spider = { root: sRoot, mixer, walkAction, attackAction, isLoadedGlb: true };
  } else {
    spider = {
      root: createProceduralFallbackProp('spider'),
      mixer: null,
      walkAction: null,
      attackAction: null,
      isLoadedGlb: false,
    };
  }

  // Add warm lit candle flames onto candelabrumTemplate
  const candelabrumTemplate = candelabrumGltf
    ? normalizeModelToHeight(candelabrumGltf.scene, 1.35, enableShadows)
    : createProceduralFallbackProp('candelabrum');
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xffb84d });
  const flameGeo = new THREE.ConeGeometry(0.026, 0.085, 6);
  [
    [0, 1.39, 0],
    [-0.31, 1.18, 0],
    [0.31, 1.18, 0],
  ].forEach(([fx, fy, fz]) => {
    const flame = new THREE.Mesh(flameGeo, flameMat);
    flame.position.set(fx, fy, fz);
    candelabrumTemplate.add(flame);
  });

  return {
    granny,
    grandpa,
    spider,
    keyTemplate: keyGltf
      ? normalizeModelToHeight(keyGltf.scene, 0.34, enableShadows)
      : createProceduralFallbackProp('key'),
    padlockTemplate: padlockGltf
      ? normalizeModelToHeight(padlockGltf.scene, 0.32, enableShadows)
      : createProceduralFallbackProp('padlock'),
    hammerTemplate,
    pepperTemplate: createPepperJarTemplate(),
    skullTemplate: skullGltf
      ? normalizeModelToHeight(skullGltf.scene, 0.32, enableShadows)
      : createProceduralFallbackProp('skull'),
    bedTemplate: bedGltf
      ? normalizeModelToHeight(bedGltf.scene, 0.85, enableShadows)
      : createProceduralFallbackProp('bed'),
    bookshelfTemplate: bookshelfGltf
      ? normalizeModelToHeight(bookshelfGltf.scene, 2.2, enableShadows)
      : createProceduralFallbackProp('bookshelf'),
    fireplaceTemplate: fireplaceGltf
      ? normalizeModelToHeight(fireplaceGltf.scene, 1.95, enableShadows)
      : createProceduralFallbackProp('fireplace'),
    drawerTemplate: drawerGltf
      ? normalizeModelToHeight(drawerGltf.scene, 1.05, enableShadows)
      : createProceduralFallbackProp('drawer'),
    candelabrumTemplate,
    loadedCount,
  };
}

function applyBoneDelta(
  rig: ElderRig,
  key: keyof ElderRig['bones'],
  rx: number,
  ry: number,
  rz: number,
): void {
  const bone = rig.bones[key];
  const rest = rig.restQuats[key];
  if (!bone) return;
  if (rest) {
    _animEuler.set(rx, ry, rz);
    _animQuat.setFromEuler(_animEuler);
    bone.quaternion.copy(rest).multiply(_animQuat);
  } else {
    bone.rotation.set(rx, ry, rz);
  }
}

export function updateElderPose(
  rig: ElderRig,
  role: 'granny' | 'grandpa',
  behavior: GrannyBehavior,
  walkPhase: number,
  elapsed: number,
  windup: number,
): void {
  const isMoving = behavior !== 'STUNNED';
  const amp = behavior === 'CHASE' ? 0.52 : isMoving ? 0.34 : 0.04;
  const swing = Math.sin(walkPhase) * amp;
  const hunch = role === 'granny' ? 0.24 : 0.14;

  // Stunned posture leans back and sways dizzily
  if (behavior === 'STUNNED') {
    applyBoneDelta(rig, 'torso', -0.22, Math.sin(elapsed * 5.2) * 0.14, Math.cos(elapsed * 4.1) * 0.08);
    applyBoneDelta(rig, 'chest', -0.1, 0, Math.sin(elapsed * 6.0) * 0.1);
    applyBoneDelta(rig, 'head', 0.25, Math.sin(elapsed * 7.5) * 0.35, Math.cos(elapsed * 6.4) * 0.22);
    applyBoneDelta(rig, 'upperLegL', 0.08, 0, 0);
    applyBoneDelta(rig, 'upperLegR', -0.08, 0, 0);
    applyBoneDelta(rig, 'lowerLegL', 0.1, 0, 0);
    applyBoneDelta(rig, 'lowerLegR', 0.1, 0, 0);
    applyBoneDelta(rig, 'upperArmL', -0.2, 0, 0.92);
    applyBoneDelta(rig, 'lowerArmL', 0, 0, 0.55);
    applyBoneDelta(rig, 'upperArmR', -0.2, 0, -0.92);
    applyBoneDelta(rig, 'lowerArmR', 0, 0, -0.55);
    rig.eyeGlow.intensity = 0.2;
    return;
  }

  applyBoneDelta(
    rig,
    'torso',
    hunch + Math.sin(elapsed * 2.4) * 0.03,
    0,
    Math.sin(walkPhase) * 0.04,
  );
  applyBoneDelta(rig, 'chest', role === 'granny' ? 0.18 : 0.1, 0, Math.sin(walkPhase) * 0.05);
  applyBoneDelta(
    rig,
    'head',
    behavior === 'CHASE' ? -0.22 : -0.08,
    Math.sin(elapsed * (role === 'granny' ? 1.9 : 1.35)) * 0.14,
    Math.sin(elapsed * 3.1) * 0.12 + Math.cos(elapsed * 7.3) * 0.04,
  );

  // Limping stride
  applyBoneDelta(rig, 'upperLegL', swing, 0, 0);
  applyBoneDelta(rig, 'upperLegR', -swing * 0.85, 0, 0);
  applyBoneDelta(rig, 'lowerLegL', Math.max(0, -swing * 0.65), 0, 0);
  applyBoneDelta(rig, 'lowerLegR', Math.max(0, swing * 0.65), 0, 0);

  // Natural downward/forward arm hang for both Granny & Grandpa skeletons
  const chaseSwing = behavior === 'CHASE' ? 0.55 + windup * 0.5 : 0;
  applyBoneDelta(rig, 'upperArmL', -1.34, 0.26 + swing * 0.35, -0.33 - swing * 0.4);
  applyBoneDelta(rig, 'lowerArmL', -0.28, 0, 0);
  applyBoneDelta(rig, 'upperArmR', -1.34 + chaseSwing * 0.25, -0.26 - chaseSwing * 0.5 - swing * 0.35, 0.33 + swing * 0.4);
  applyBoneDelta(rig, 'lowerArmR', -0.35 - chaseSwing * 0.45, 0, 0);

  rig.eyeGlow.intensity = behavior === 'CHASE' ? 1.7 : behavior === 'INVESTIGATE' ? 1.15 : 0.65;
}

export const updateGrannyPose = updateElderPose;
