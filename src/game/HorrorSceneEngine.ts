import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { HorrorAudioEngine } from './audioEngine';
import {
  createSimulationState,
  dropOrThrowHeldItem,
  interactWithObject,
  isGrandpaActive,
  isGrannyActive,
  stepSimulation,
  type SimulationState,
} from './horrorLogic';
import {
  GRID_COLS,
  GRID_ROWS,
  MANSION_LAYOUT,
  TILE_SIZE,
  getRoomAtWorld,
  gridToWorld,
} from './mansionMap';
import {
  loadHorrorModels,
  updateElderPose,
  type LoadedModels,
} from './modelLoader';
import { createProceduralTextures, type ProceduralTextureSet } from './textures';
import {
  DIFFICULTY_CONFIGS,
  ITEM_METADATA,
  type Difficulty,
  type EnemyPreset,
  type GamePhase,
  type GameSettings,
  type HudSnapshot,
  type InteractableState,
  type ItemId,
} from './types';

const _v3A = new THREE.Vector3();
const _v3B = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();

export class HorrorSceneEngine {
  private mountEl: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private textures: ProceduralTextureSet;
  private audio = new HorrorAudioEngine();

  private models: LoadedModels | null = null;
  private sim: SimulationState;
  private settings: GameSettings;
  private onHudUpdate: (snapshot: HudSnapshot) => void;

  private frameId = 0;
  private isDisposed = false;
  private lastTimeMs = 0;
  private hudSyncTimer = 0;
  private heartbeatTimer = 0;
  private clockChimeTimer = 18;
  private grannyWalkPhase = 0;
  private grandpaWalkPhase = 0;
  private walkBobPhase = 0;
  private cameraPitch = -0.04;
  private trauma = 0;
  private currentPromptTarget: InteractableState | null = null;
  private lastDiscreteStateKey = '';

  // Dynamic 3D scene references
  private itemMeshes = new Map<string, THREE.Object3D>();
  private drawerDoorMeshes = new Map<string, THREE.Object3D>();
  private exitPlanksGroup = new THREE.Group();
  private exitPadlockMesh: THREE.Object3D | null = null;
  private exitDoorLeaf = new THREE.Group();
  private clockPendulum: THREE.Object3D | null = null;
  private candleLights: THREE.PointLight[] = [];
  private flashlight: THREE.SpotLight;
  private flashlightTarget = new THREE.Object3D();
  private heldViewRoot = new THREE.Group();
  private heldViewItem: THREE.Object3D | null = null;
  private lastHeldItemId: ItemId | null = null;
  private grannyContactShadow: THREE.Mesh;
  private grandpaContactShadow: THREE.Mesh;
  private spiderContactShadow: THREE.Mesh;

  // Input state
  private keys = new Set<string>();
  private virtualForward = 0;
  private virtualRight = 0;
  private virtualCrouch = false;
  private isDraggingLook = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private pointerLocked = false;
  private resizeObserver: ResizeObserver;

  constructor(
    mountEl: HTMLElement,
    initialSettings: GameSettings,
    autostart: boolean,
    onHudUpdate: (snapshot: HudSnapshot) => void,
  ) {
    this.mountEl = mountEl;
    this.settings = { ...initialSettings };
    this.onHudUpdate = onHudUpdate;
    this.sim = createSimulationState(
      initialSettings.difficulty,
      autostart ? 'playing' : 'title',
      initialSettings.enemyPreset,
    );
    this.audio.setVolume(initialSettings.volume);
    this.audio.setSfxEnabled(initialSettings.sfxEnabled);

    // 1. Software WebGL probe
    this.isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    // 2. Renderer setup
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.14;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2),
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const w = Math.max(1, mountEl.clientWidth || window.innerWidth);
    const h = Math.max(1, mountEl.clientHeight || window.innerHeight);
    this.renderer.setSize(w, h);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.setAttribute('data-testid', 'horror-canvas');
    mountEl.appendChild(this.renderer.domElement);

    // 3. Scene, Camera & Studio RoomEnvironment
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0b0b10);
    this.scene.fog = new THREE.FogExp2(0x0b0b10, 0.042);

    this.camera = new THREE.PerspectiveCamera(68, w / h, 0.08, 70);
    this.camera.rotation.order = 'YXZ';
    this.scene.add(this.camera);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextures(maxAniso);

    // 4. Lighting Rig
    const hemi = new THREE.HemisphereLight(0x637896, 0x241711, 0.78);
    this.scene.add(hemi);

    const moonKey = new THREE.DirectionalLight(0xc9d7ea, 0.75);
    moonKey.position.set(12, 22, 10);
    moonKey.castShadow = !this.isSoftwareGl;
    moonKey.shadow.mapSize.set(1024, 1024);
    moonKey.shadow.camera.near = 2;
    moonKey.shadow.camera.far = 45;
    moonKey.shadow.camera.left = -20;
    moonKey.shadow.camera.right = 20;
    moonKey.shadow.camera.top = 20;
    moonKey.shadow.camera.bottom = -20;
    moonKey.shadow.bias = -0.0005;
    moonKey.shadow.normalBias = 0.02;
    this.scene.add(moonKey);

    this.flashlight = new THREE.SpotLight(
      0xffe7c2,
      2.6,
      19,
      Math.PI / 5.2,
      0.58,
      1.35,
    );
    this.flashlight.position.set(0.14, -0.1, -0.05);
    this.flashlightTarget.position.set(0, -0.06, -5);
    this.camera.add(this.flashlight);
    this.camera.add(this.flashlightTarget);
    this.flashlight.target = this.flashlightTarget;

    // Held viewmodel root
    this.heldViewRoot.position.set(0.32, -0.26, -0.52);
    this.camera.add(this.heldViewRoot);

    // Contact shadow discs for Granny, Grandpa & Spider
    const shadowMat = new THREE.MeshBasicMaterial({
      map: this.textures.contactShadow,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    const shadowGeo = new THREE.CircleGeometry(0.65, 20);
    shadowGeo.rotateX(-Math.PI / 2);

    this.grannyContactShadow = new THREE.Mesh(shadowGeo, shadowMat);
    this.grannyContactShadow.position.y = 0.015;
    this.scene.add(this.grannyContactShadow);

    this.grandpaContactShadow = new THREE.Mesh(shadowGeo, shadowMat);
    this.grandpaContactShadow.position.y = 0.015;
    this.scene.add(this.grandpaContactShadow);

    this.spiderContactShadow = new THREE.Mesh(shadowGeo, shadowMat);
    this.spiderContactShadow.scale.setScalar(0.85);
    this.spiderContactShadow.position.y = 0.015;
    this.scene.add(this.spiderContactShadow);

    // 5. Build Mansion Architecture + Grandfather Clock
    this.buildMansionArchitecture();

    // 6. Resize & Input Listeners
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(mountEl);
    this.bindEvents();

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // 7. Async Load CC0 GLB Models
    void this.initModels();

    // 8. Start loop (snap camera if autostarting)
    if (autostart) {
      this.camera.position.set(this.sim.playerPos.x, 1.62, this.sim.playerPos.z);
      this.camera.rotation.set(this.cameraPitch, this.sim.playerYaw, 0);
    }
    this.lastTimeMs = performance.now();
    this.emitHudSnapshot();
    this.scheduleNextFrame();
  }

  private async initModels(): Promise<void> {
    const loaded = await loadHorrorModels(!this.isSoftwareGl);
    if (this.isDisposed) return;
    this.models = loaded;

    // Place Granny
    loaded.granny.root.position.set(this.sim.grannyPos.x, 0, this.sim.grannyPos.z);
    loaded.granny.root.rotation.y = this.sim.grannyYaw;
    loaded.granny.root.visible = isGrannyActive(this.sim.enemyPreset);
    this.grannyContactShadow.visible = loaded.granny.root.visible;
    this.scene.add(loaded.granny.root);

    // Place Grandpa
    loaded.grandpa.root.position.set(this.sim.grandpaPos.x, 0, this.sim.grandpaPos.z);
    loaded.grandpa.root.rotation.y = this.sim.grandpaYaw;
    loaded.grandpa.root.visible = isGrandpaActive(this.sim.enemyPreset);
    this.grandpaContactShadow.visible = loaded.grandpa.root.visible;
    this.scene.add(loaded.grandpa.root);

    // Place Spider
    loaded.spider.root.position.set(this.sim.spiderPos.x, 0, this.sim.spiderPos.z);
    loaded.spider.root.visible = DIFFICULTY_CONFIGS[this.sim.difficulty].spiderActive;
    this.scene.add(loaded.spider.root);

    // Place static furniture
    this.populateMansionFurniture(loaded);

    // Place Padlock GLB onto Front Exit Door
    const pad = loaded.padlockTemplate.clone();
    pad.scale.setScalar(1.35);
    pad.position.set(0.32, 1.15, -0.18);
    this.exitPadlockMesh = pad;
    this.exitDoorLeaf.add(pad);

    this.syncInteractableMeshes();
    this.emitHudSnapshot();
  }

  private buildMansionArchitecture(): void {
    const worldW = GRID_COLS * TILE_SIZE;
    const worldD = GRID_ROWS * TILE_SIZE;
    const wallH = 3.6;

    // Floorboards
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.textures.woodColor,
      bumpMap: this.isSoftwareGl ? null : this.textures.woodBump,
      bumpScale: 0.03,
      roughness: 0.78,
      metalness: 0.06,
    });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(worldW, worldD), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);

    // Ceiling
    const ceilMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.textures.ceilingColor,
      roughness: 0.92,
      metalness: 0.02,
    });
    const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(worldW, worldD), ceilMat);
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.y = wallH;
    this.scene.add(ceiling);

    // Hallway Runner Rug
    const rugMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.textures.rugColor,
      roughness: 0.92,
      metalness: 0.02,
    });
    const hallwayRug = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.02, 22), rugMat);
    const hallCenter = gridToWorld(8, 8);
    hallwayRug.position.set(hallCenter.x, 0.025, hallCenter.z);
    hallwayRug.receiveShadow = true;
    this.scene.add(hallwayRug);

    // Instanced Walls
    const wallCells: { x: number; z: number }[] = [];
    for (let r = 0; r < GRID_ROWS; r++) {
      for (let c = 0; c < GRID_COLS; c++) {
        if (MANSION_LAYOUT[r][c] === '#') {
          wallCells.push(gridToWorld(c, r));
        }
      }
    }

    const wallGeo = new THREE.BoxGeometry(TILE_SIZE, wallH, TILE_SIZE);
    const wallMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: this.textures.wallColor,
      bumpMap: this.isSoftwareGl ? null : this.textures.wallBump,
      bumpScale: 0.04,
      roughness: 0.86,
      metalness: 0.04,
    });
    const wallInst = new THREE.InstancedMesh(wallGeo, wallMat, wallCells.length);
    wallInst.castShadow = !this.isSoftwareGl;
    wallInst.receiveShadow = true;

    wallCells.forEach((pos, idx) => {
      _mat4.makeTranslation(pos.x, wallH / 2, pos.z);
      wallInst.setMatrixAt(idx, _mat4);
    });
    wallInst.instanceMatrix.needsUpdate = true;
    wallInst.computeBoundingSphere();
    this.scene.add(wallInst);

    // Overhead Timber Beams
    const beamGeo = new THREE.BoxGeometry(worldW - 2, 0.24, 0.34);
    const beamMat = new THREE.MeshStandardMaterial({
      color: 0x241810,
      roughness: 0.88,
      metalness: 0.05,
    });
    const beamRows = [2, 5, 8, 11, 14];
    const beamInst = new THREE.InstancedMesh(beamGeo, beamMat, beamRows.length);
    beamRows.forEach((r, idx) => {
      const p = gridToWorld(8, r);
      _mat4.makeTranslation(0, wallH - 0.14, p.z);
      beamInst.setMatrixAt(idx, _mat4);
    });
    beamInst.instanceMatrix.needsUpdate = true;
    beamInst.computeBoundingSphere();
    this.scene.add(beamInst);

    // Composite Front Exit Door at c=8, r=15
    const exitCell = gridToWorld(8, 15);
    const frameGroup = new THREE.Group();
    frameGroup.position.set(exitCell.x, 0, exitCell.z);

    const darkOak = new THREE.MeshStandardMaterial({ color: 0x2d1b12, roughness: 0.72, metalness: 0.08 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xc59a3e, roughness: 0.28, metalness: 0.85 });
    const plankMat = new THREE.MeshStandardMaterial({ color: 0x5c3e26, roughness: 0.88, metalness: 0.02 });

    const jambGeo = new THREE.BoxGeometry(0.18, 2.75, 0.36);
    const jambL = new THREE.Mesh(jambGeo, darkOak);
    jambL.position.set(-0.92, 1.375, -0.75);
    const jambR = new THREE.Mesh(jambGeo, darkOak);
    jambR.position.set(0.92, 1.375, -0.75);
    const lintel = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.25, 0.38), darkOak);
    lintel.position.set(0, 2.75, -0.75);
    frameGroup.add(jambL, jambR, lintel);

    this.exitDoorLeaf.position.set(-0.82, 0, -0.75);
    const leafMesh = new THREE.Mesh(new THREE.BoxGeometry(1.64, 2.6, 0.14), darkOak);
    leafMesh.position.set(0.82, 1.3, 0);
    const panelMat = new THREE.MeshStandardMaterial({ color: 0x20130c, roughness: 0.65 });
    const panelUpper = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.9, 0.17), panelMat);
    panelUpper.position.set(0.82, 1.9, 0);
    const panelLower = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.85, 0.17), panelMat);
    panelLower.position.set(0.82, 0.72, 0);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 10), brassMat);
    knob.position.set(1.44, 1.15, -0.11);
    const lockPlate = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.24, 0.18), brassMat);
    lockPlate.position.set(1.44, 1.15, 0);
    this.exitDoorLeaf.add(leafMesh, panelUpper, panelLower, knob, lockPlate);
    frameGroup.add(this.exitDoorLeaf);

    this.exitPlanksGroup.position.set(0, 0, -0.92);
    for (let i = 0; i < 3; i++) {
      const plank = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.18, 0.06), plankMat);
      plank.position.set(0, 0.65 + i * 0.65, 0);
      plank.rotation.z = (i - 1) * 0.08;
      this.exitPlanksGroup.add(plank);
    }
    frameGroup.add(this.exitPlanksGroup);
    this.scene.add(frameGroup);

    // Composite Antique Grandfather Clock in Grand Hallway (c=6.8, r=10.1 facing +X)
    const clockPos = gridToWorld(6.8, 10.1);
    const clockGroup = new THREE.Group();
    clockGroup.position.set(clockPos.x, 0, clockPos.z);
    clockGroup.rotation.y = Math.PI / 2;

    const clockBody = new THREE.Mesh(new THREE.BoxGeometry(0.65, 2.35, 0.42), darkOak);
    clockBody.position.y = 1.175;
    const clockCrown = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.18, 0.48), darkOak);
    clockCrown.position.y = 2.4;
    const clockFace = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.22, 0.04, 16),
      new THREE.MeshStandardMaterial({ color: 0xe6d8bc, roughness: 0.5 }),
    );
    clockFace.rotation.x = Math.PI / 2;
    clockFace.position.set(0, 1.95, 0.21);
    const clockTrim = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.025, 8, 18), brassMat);
    clockTrim.position.set(0, 1.95, 0.22);

    const pendulumPivot = new THREE.Group();
    pendulumPivot.position.set(0, 1.55, 0.22);
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.72, 6), brassMat);
    rod.position.y = -0.36;
    const bob = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.03, 12), brassMat);
    bob.rotation.x = Math.PI / 2;
    bob.position.y = -0.72;
    pendulumPivot.add(rod, bob);
    this.clockPendulum = pendulumPivot;

    clockGroup.add(clockBody, clockCrown, clockFace, clockTrim, pendulumPivot);
    this.scene.add(clockGroup);

    // 2 Warm Candle PointLights
    const lightSpots = [gridToWorld(8, 12.5), gridToWorld(8, 4.0)];
    lightSpots.forEach((pos, idx) => {
      const pl = new THREE.PointLight(
        idx === 0 ? 0xffa64d : 0xff8d42,
        1.9,
        18.0,
        1.35,
      );
      pl.position.set(pos.x, 2.45, pos.z);
      this.scene.add(pl);
      this.candleLights.push(pl);
    });
  }

  private populateMansionFurniture(loaded: LoadedModels): void {
    const place = (template: THREE.Group, col: number, row: number, rotY = 0, scale = 1) => {
      const inst = template.clone();
      const pos = gridToWorld(col, row);
      inst.position.set(pos.x, 0, pos.z);
      inst.rotation.y = rotY;
      if (scale !== 1) inst.scale.setScalar(scale);
      this.scene.add(inst);
      return inst;
    };

    place(loaded.bedTemplate, 1.7, 3.8, Math.PI / 2, 1.15);
    place(loaded.candelabrumTemplate, 4.4, 3.8, 0, 1.0);

    place(loaded.bookshelfTemplate, 11.8, 1.4, 0, 1.05);
    place(loaded.bookshelfTemplate, 13.1, 1.4, 0, 1.05);
    place(loaded.candelabrumTemplate, 14.3, 3.8, 0, 1.0);
    const libSkull = place(loaded.skullTemplate, 14.3, 1.8, -0.4, 1.0);
    libSkull.position.y = 1.06;

    place(loaded.fireplaceTemplate, 1.45, 8.0, Math.PI / 2, 1.15);
    place(loaded.candelabrumTemplate, 4.2, 8.8, 0, 1.0);

    place(loaded.drawerTemplate, 14.3, 8.2, -Math.PI / 2, 1.0);
    place(loaded.bookshelfTemplate, 12.0, 14.2, Math.PI, 1.0);
    place(loaded.candelabrumTemplate, 8.0, 13.8, 0, 1.05);
    place(loaded.skullTemplate, 2.0, 11.7, 0.5, 1.2);
  }

  private syncInteractableMeshes(): void {
    this.itemMeshes.forEach((m) => this.scene.remove(m));
    this.itemMeshes.clear();
    this.drawerDoorMeshes.forEach((m) => this.scene.remove(m));
    this.drawerDoorMeshes.clear();

    const wardMat = new THREE.MeshStandardMaterial({ color: 0x322015, roughness: 0.78 });
    const wardSlatsMat = new THREE.MeshStandardMaterial({ color: 0x21140d, roughness: 0.85 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xb98d35, roughness: 0.3, metalness: 0.85 });

    for (const item of this.sim.interactables) {
      if (item.kind === 'item') {
        if (item.collected) continue;
        let mesh: THREE.Object3D;
        if (item.itemId === 'hammer' && this.models) {
          mesh = this.models.hammerTemplate.clone();
          mesh.rotation.x = Math.PI / 2;
          mesh.position.set(item.x, 0.25, item.z);
        } else if (item.itemId === 'padlock_key' && this.models) {
          mesh = this.models.keyTemplate.clone();
          mesh.position.set(item.x, 0.16, item.z);
        } else if (item.itemId === 'master_key' && this.models) {
          mesh = this.models.keyTemplate.clone();
          mesh.traverse((c) => {
            if ((c as THREE.Mesh).isMesh) {
              const m = ((c as THREE.Mesh).material as THREE.MeshStandardMaterial).clone();
              m.color.setHex(0xf3be4b);
              m.emissive.setHex(0x3a2600);
              (c as THREE.Mesh).material = m;
            }
          });
          mesh.position.set(item.x, 0.16, item.z);
        } else if (item.itemId === 'stun_pepper' && this.models) {
          mesh = this.models.pepperTemplate.clone();
          mesh.position.set(item.x, 0.12, item.z);
        } else {
          const urnGroup = new THREE.Group();
          const pts = [
            new THREE.Vector2(0.08, 0),
            new THREE.Vector2(0.16, 0.14),
            new THREE.Vector2(0.15, 0.28),
            new THREE.Vector2(0.09, 0.38),
            new THREE.Vector2(0.12, 0.44),
          ];
          const urnGeo = new THREE.LatheGeometry(pts, 14);
          const urnMat = new THREE.MeshStandardMaterial({
            color: 0x865642,
            roughness: 0.72,
            metalness: 0.1,
          });
          const body = new THREE.Mesh(urnGeo, urnMat);
          const rim = new THREE.Mesh(
            new THREE.TorusGeometry(0.11, 0.018, 8, 16),
            new THREE.MeshStandardMaterial({ color: 0x4f3529, roughness: 0.45, metalness: 0.3 }),
          );
          rim.rotation.x = Math.PI / 2;
          rim.position.y = 0.44;
          urnGroup.add(body, rim);
          urnGroup.position.set(item.x, 0, item.z);
          mesh = urnGroup;
        }
        this.scene.add(mesh);
        this.itemMeshes.set(item.id, mesh);
      } else if (item.kind === 'drawer') {
        const g = this.models
          ? this.models.drawerTemplate.clone()
          : new THREE.Group();
        g.position.set(item.x, 0, item.z);
        g.rotation.y = item.x > 0 ? -Math.PI / 2 : Math.PI / 2;
        this.scene.add(g);
        this.drawerDoorMeshes.set(item.id, g);
      } else if (item.kind === 'hiding') {
        const wardrobe = new THREE.Group();
        const body = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.25, 0.85), wardMat);
        body.position.y = 1.125;
        const doorL = new THREE.Mesh(new THREE.BoxGeometry(0.48, 2.0, 0.06), wardSlatsMat);
        doorL.position.set(-0.26, 1.1, 0.43);
        const doorR = new THREE.Mesh(new THREE.BoxGeometry(0.48, 2.0, 0.06), wardSlatsMat);
        doorR.position.set(0.26, 1.1, 0.43);
        const handleL = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 8), brassMat);
        handleL.position.set(-0.08, 1.1, 0.47);
        const handleR = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 8), brassMat);
        handleR.position.set(0.08, 1.1, 0.47);
        wardrobe.add(body, doorL, doorR, handleL, handleR);
        wardrobe.position.set(item.x, 0, item.z);
        wardrobe.rotation.y = item.x > 0 ? -Math.PI / 2 : 0;
        this.scene.add(wardrobe);
        this.drawerDoorMeshes.set(item.id, wardrobe);
      }
    }
  }

  private syncHeldViewmodel(itemId: ItemId | null): void {
    if (itemId === this.lastHeldItemId) return;
    this.lastHeldItemId = itemId;
    if (this.heldViewItem) {
      this.heldViewRoot.remove(this.heldViewItem);
      this.heldViewItem = null;
    }
    if (!itemId || !this.models) return;

    let mesh: THREE.Object3D;
    if (itemId === 'hammer') {
      mesh = this.models.hammerTemplate.clone();
      mesh.scale.setScalar(0.65);
      mesh.rotation.set(-0.35, -0.4, 0.25);
    } else if (itemId === 'padlock_key' || itemId === 'master_key') {
      mesh = this.models.keyTemplate.clone();
      mesh.scale.setScalar(0.75);
      mesh.rotation.set(0.4, 0.6, 0.2);
      if (itemId === 'master_key') {
        mesh.traverse((c) => {
          if ((c as THREE.Mesh).isMesh) {
            const m = ((c as THREE.Mesh).material as THREE.MeshStandardMaterial).clone();
            m.color.setHex(0xf3be4b);
            (c as THREE.Mesh).material = m;
          }
        });
      }
    } else if (itemId === 'stun_pepper') {
      mesh = this.models.pepperTemplate.clone();
      mesh.scale.setScalar(0.75);
      mesh.position.set(0, -0.05, 0);
    } else {
      mesh = new THREE.Mesh(
        new THREE.CylinderGeometry(0.07, 0.09, 0.2, 10),
        new THREE.MeshStandardMaterial({ color: 0x6c7a82, roughness: 0.7 }),
      );
    }
    this.heldViewItem = mesh;
    this.heldViewRoot.add(mesh);
  }

  private findClosestInteractable(): InteractableState | null {
    if (this.sim.playerHiding) {
      return {
        id: this.sim.hidingSpotId || 'exit_hide',
        kind: 'hiding',
        label: 'Leave Cover',
        x: this.sim.playerPos.x,
        z: this.sim.playerPos.z,
        room: 'bedroom',
      };
    }

    let best: InteractableState | null = null;
    let bestScore = Infinity;

    const fwdX = -Math.sin(this.sim.playerYaw);
    const fwdZ = -Math.cos(this.sim.playerYaw);

    for (const item of this.sim.interactables) {
      if (item.kind === 'item' && item.collected) continue;
      if (item.kind === 'drawer' && item.opened) continue;

      const dx = item.x - this.sim.playerPos.x;
      const dz = item.z - this.sim.playerPos.z;
      const dist = Math.hypot(dx, dz);
      const maxRange = item.kind === 'exit_door' ? 2.5 : 2.15;
      if (dist > maxRange) continue;

      const dot = dist > 0.05 ? (dx * fwdX + dz * fwdZ) / dist : 1;
      if (dot < 0.25 && dist > 1.0) continue;

      const score = dist - dot * 0.4;
      if (score < bestScore) {
        bestScore = score;
        best = item;
      }
    }
    return best;
  }

  private getPromptLabel(item: InteractableState | null): string | null {
    if (!item) return null;
    if (this.sim.playerHiding) return '[E] Exit Cover';
    if (item.kind === 'item') return `[E] Pick up ${item.label}`;
    if (item.kind === 'drawer') return `[E] Search ${item.label}`;
    if (item.kind === 'hiding') return `[E] Hide in ${item.label}`;
    if (item.kind === 'exit_door') {
      const p = this.sim.exitProgress;
      if (!p.planksRemoved) {
        return this.sim.heldItem === 'hammer'
          ? '[E] Break Wooden Planks'
          : 'Barred Planks (Need Rusty Hammer)';
      }
      if (!p.padlockUnlocked) {
        return this.sim.heldItem === 'padlock_key'
          ? '[E] Unlock Iron Padlock'
          : 'Iron Padlock (Need Padlock Key)';
      }
      if (!p.masterUnlocked) {
        return this.sim.heldItem === 'master_key'
          ? '[E] Unlock & Escape Manor!'
          : 'Master Deadbolt (Need Master Key)';
      }
    }
    return `[E] ${item.label}`;
  }

  public updateSettings(next: GameSettings): void {
    this.settings = { ...next };
    this.audio.setVolume(next.volume);
    this.audio.setSfxEnabled(next.sfxEnabled);

    if (this.sim.phase === 'title') {
      this.sim.difficulty = next.difficulty;
      this.sim.enemyPreset = next.enemyPreset;
      this.syncActorVisibility();
      this.emitHudSnapshot();
    }
  }

  private syncActorVisibility(): void {
    if (!this.models) return;
    this.models.granny.root.visible = isGrannyActive(this.sim.enemyPreset);
    this.grannyContactShadow.visible = this.models.granny.root.visible;

    this.models.grandpa.root.visible = isGrandpaActive(this.sim.enemyPreset);
    this.grandpaContactShadow.visible = this.models.grandpa.root.visible;

    this.models.spider.root.visible = DIFFICULTY_CONFIGS[this.sim.difficulty].spiderActive;
  }

  public startNewGame(difficulty: Difficulty, enemyPreset: EnemyPreset = this.settings.enemyPreset): void {
    this.audio.unlock();
    this.settings.difficulty = difficulty;
    this.settings.enemyPreset = enemyPreset;
    this.sim = createSimulationState(difficulty, 'playing', enemyPreset);
    this.cameraPitch = -0.02;
    this.camera.position.set(this.sim.playerPos.x, 1.62, this.sim.playerPos.z);
    this.camera.rotation.set(this.cameraPitch, this.sim.playerYaw, 0);
    this.trauma = 0;
    this.clockChimeTimer = 22;
    this.virtualForward = 0;
    this.virtualRight = 0;
    this.virtualCrouch = false;
    this.lastHeldItemId = null;
    this.syncHeldViewmodel(null);
    this.syncInteractableMeshes();
    this.syncActorVisibility();
    this.exitPlanksGroup.visible = true;
    if (this.exitPadlockMesh) this.exitPadlockMesh.visible = true;
    this.exitDoorLeaf.rotation.y = 0;

    const enemyLabel =
      enemyPreset === 'both'
        ? 'Granny & Grandpa patrol the halls'
        : enemyPreset === 'granny'
        ? 'Granny hunts every sound'
        : 'Grandpa guards the corridors';
    this.sim.statusBanner = `Day 1 — ${enemyLabel}. Find the Hammer & Keys to escape.`;
    this.sim.statusBannerTimer = 4.2;
    this.audio.setAmbientActive(true);
    this.emitHudSnapshot();
  }

  public setPhase(phase: GamePhase): void {
    this.sim.phase = phase;
    if (phase === 'paused' || phase === 'title' || phase === 'gameover' || phase === 'victory') {
      this.audio.setAmbientActive(false);
      this.keys.clear();
      this.virtualForward = 0;
      this.virtualRight = 0;
      this.virtualCrouch = false;
      this.syncActorVisibility();
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock?.();
      }
    } else if (phase === 'playing') {
      this.audio.unlock();
      this.audio.setAmbientActive(true);
    }
    this.emitHudSnapshot();
  }

  public toggleMute(): boolean {
    const next = !this.audio.isMuted();
    this.audio.setMuted(next);
    this.emitHudSnapshot();
    return next;
  }

  public playUiClick(): void {
    this.audio.unlock();
    this.audio.playUiClick();
  }

  public setVirtualMove(forward: number, right: number): void {
    this.virtualForward = Math.max(-1, Math.min(1, forward));
    this.virtualRight = Math.max(-1, Math.min(1, right));
  }

  public setVirtualCrouch(crouching: boolean): void {
    this.virtualCrouch = crouching;
  }

  public applyLookDelta(dx: number, dy: number): void {
    if (this.sim.phase !== 'playing') return;
    const sens = this.settings.lookSensitivity;
    this.sim.playerYaw -= dx * 0.005 * sens;
    this.cameraPitch = THREE.MathUtils.clamp(
      this.cameraPitch - dy * 0.0038 * sens,
      -1.15,
      1.15,
    );
  }

  public triggerInteract(): void {
    if (this.sim.phase !== 'playing') return;
    const target = this.findClosestInteractable();
    if (!target && !this.sim.playerHiding) return;

    const res = interactWithObject(this.sim, target ? target.id : 'exit_hide');
    if (res.soundEvent) {
      this.audio.playInteract(res.soundEvent);
    }
    this.sim.statusBanner = res.message;
    this.sim.statusBannerTimer = 2.8;

    if (res.success) {
      this.syncInteractableMeshes();
      this.syncHeldViewmodel(this.sim.heldItem);
      this.exitPlanksGroup.visible = !this.sim.exitProgress.planksRemoved;
      if (this.exitPadlockMesh) {
        this.exitPadlockMesh.visible = !this.sim.exitProgress.padlockUnlocked;
      }
      if (this.sim.exitProgress.masterUnlocked) {
        this.exitDoorLeaf.rotation.y = -Math.PI * 0.45;
      }
    }
    this.emitHudSnapshot();
  }

  public triggerDropItem(): void {
    if (this.sim.phase !== 'playing') return;
    const outcome = dropOrThrowHeldItem(this.sim);
    if (outcome.thrown) {
      if (outcome.pepperStunned) {
        this.audio.playPepperStun();
      } else {
        this.audio.playInteract('smash');
      }
      this.syncInteractableMeshes();
      this.syncHeldViewmodel(this.sim.heldItem);
      this.emitHudSnapshot();
    }
  }

  private bindEvents(): void {
    const canvas = this.renderer.domElement;

    const onKeyDown = (e: KeyboardEvent) => {
      if (this.isDisposed) return;
      if (this.sim.phase !== 'playing') return;

      this.keys.add(e.code);

      if (e.code === 'KeyE' || e.code === 'KeyF') {
        e.preventDefault();
        this.triggerInteract();
      } else if (e.code === 'KeyQ' || e.code === 'Space') {
        e.preventDefault();
        this.triggerDropItem();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      this.keys.delete(e.code);
    };

    const onBlur = () => {
      this.keys.clear();
      this.virtualForward = 0;
      this.virtualRight = 0;
      this.isDraggingLook = false;
    };

    const onPointerDown = (e: PointerEvent) => {
      this.audio.unlock();
      if (this.sim.phase !== 'playing') return;
      this.isDraggingLook = true;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      if (
        e.pointerType === 'mouse' &&
        document.pointerLockElement !== canvas &&
        typeof canvas.requestPointerLock === 'function'
      ) {
        try {
          const maybePromise = canvas.requestPointerLock() as unknown as Promise<void> | undefined;
          if (maybePromise && typeof maybePromise.catch === 'function') {
            maybePromise.catch(() => {
              // Ignore in headless/iframe
            });
          }
        } catch {
          // Ignore pointer lock failure
        }
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (this.sim.phase !== 'playing') return;
      const sens = this.settings.lookSensitivity;
      if (document.pointerLockElement === canvas) {
        this.sim.playerYaw -= e.movementX * 0.0024 * sens;
        this.cameraPitch = THREE.MathUtils.clamp(
          this.cameraPitch - e.movementY * 0.0022 * sens,
          -1.15,
          1.15,
        );
      } else if (this.isDraggingLook) {
        const dx = e.clientX - this.lastPointerX;
        const dy = e.clientY - this.lastPointerY;
        this.lastPointerX = e.clientX;
        this.lastPointerY = e.clientY;
        this.sim.playerYaw -= dx * 0.0045 * sens;
        this.cameraPitch = THREE.MathUtils.clamp(
          this.cameraPitch - dy * 0.0035 * sens,
          -1.15,
          1.15,
        );
      }
    };

    const onPointerUp = () => {
      this.isDraggingLook = false;
    };

    const onPointerLockChange = () => {
      this.pointerLocked = document.pointerLockElement === canvas;
      this.emitHudSnapshot();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    canvas.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    document.addEventListener('pointerlockchange', onPointerLockChange);

    this.cleanupListeners = () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      document.removeEventListener('pointerlockchange', onPointerLockChange);
    };
  }

  private cleanupListeners: () => void = () => {};

  private handleResize(): void {
    const w = Math.max(1, this.mountEl.clientWidth || window.innerWidth);
    const h = Math.max(1, this.mountEl.clientHeight || window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private scheduleNextFrame(): void {
    if (this.isDisposed) return;
    if (this.isSoftwareGl) {
      this.afterDraw(() => this.tick());
    } else {
      this.frameId = requestAnimationFrame(() => this.tick());
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync ? gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0) : null;
    if (!sync) {
      this.frameId = window.setTimeout(cb, 80);
      return;
    }
    gl.flush();
    const poll = () => {
      if (this.isDisposed) return;
      const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private tick(): void {
    if (this.isDisposed) return;
    const now = performance.now();
    const rawDt = (now - this.lastTimeMs) / 1000;
    this.lastTimeMs = now;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

    this.updateFrame(dt, now * 0.001);
    this.renderer.render(this.scene, this.camera);
    this.scheduleNextFrame();
  }

  private updateFrame(dt: number, timeSec: number): void {
    // 1. Candle flicker & Grandfather Clock pendulum swing
    for (let i = 0; i < this.candleLights.length; i++) {
      this.candleLights[i].intensity =
        1.42 + Math.sin(timeSec * 7.2 + i * 2.1) * 0.14 + Math.cos(timeSec * 13 + i) * 0.06;
    }
    if (this.clockPendulum) {
      this.clockPendulum.rotation.z = Math.sin(timeSec * 2.1) * 0.24;
    }

    // 2. Pickup gentle rotation
    this.itemMeshes.forEach((mesh, id) => {
      if (id.includes('key') || id.includes('hammer') || id.includes('pepper')) {
        mesh.rotation.y += dt * 1.3;
      }
    });

    // 3. Title screen live camera tour in candlelit Foyer featuring Granny & Grandpa
    if (this.sim.phase === 'title') {
      const foyerCenter = gridToWorld(8, 12.6);
      const orbitAngle = timeSec * 0.18;
      const camX = foyerCenter.x + Math.sin(orbitAngle) * 0.72;
      const camZ = foyerCenter.z - 1.9 + Math.cos(orbitAngle) * 0.35;
      this.camera.position.set(camX, 1.48, camZ);

      _v3A.set(foyerCenter.x + Math.sin(timeSec * 0.35) * 0.65, 1.18, foyerCenter.z + 3.2);
      this.camera.lookAt(_v3A);

      if (this.models) {
        const g = this.models.granny;
        if (g.root.visible) {
          const gX = foyerCenter.x + 0.85 + Math.sin(timeSec * 0.55) * 0.85;
          const gZ = foyerCenter.z + 1.45;
          g.root.position.set(gX, 0, gZ);
          g.root.rotation.y = Math.cos(timeSec * 0.55) > 0 ? Math.PI / 2 : -Math.PI / 2;
          this.grannyContactShadow.position.set(gX, 0.015, gZ);
          updateElderPose(g, 'granny', 'PATROL', timeSec * 3.8, timeSec, 0);
        }

        const gp = this.models.grandpa;
        if (gp.root.visible) {
          const gpX = foyerCenter.x - 0.85 - Math.sin(timeSec * 0.42 + 1.2) * 0.85;
          const gpZ = foyerCenter.z + 2.15;
          gp.root.position.set(gpX, 0, gpZ);
          gp.root.rotation.y = Math.cos(timeSec * 0.42 + 1.2) < 0 ? Math.PI / 2 : -Math.PI / 2;
          this.grandpaContactShadow.position.set(gpX, 0.015, gpZ);
          updateElderPose(gp, 'grandpa', 'PATROL', timeSec * 3.2, timeSec, 0);
        }
      }
      return;
    }

    // 4. Active Gameplay Step (Keyboard + Virtual Touch inputs combined)
    const kbForward =
      (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) -
      (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0);
    const kbRight =
      (this.keys.has('KeyD') ? 1 : 0) -
      (this.keys.has('KeyA') ? 1 : 0);
    const moveForward = THREE.MathUtils.clamp(kbForward + this.virtualForward, -1, 1);
    const moveRight = THREE.MathUtils.clamp(kbRight + this.virtualRight, -1, 1);
    const turnInput =
      (this.keys.has('ArrowLeft') ? 1 : 0) -
      (this.keys.has('ArrowRight') ? 1 : 0);

    if (this.sim.phase === 'playing' && turnInput !== 0) {
      this.sim.playerYaw += turnInput * 2.1 * this.settings.lookSensitivity * dt;
    }

    const crouch =
      this.virtualCrouch ||
      this.keys.has('KeyC') ||
      this.keys.has('ShiftLeft') ||
      this.keys.has('ShiftRight');

    const prevPhase = this.sim.phase;
    const stepEvents = stepSimulation(
      this.sim,
      { moveForward, moveRight, crouch },
      dt,
    );

    if (stepEvents.footstep) {
      this.audio.playFootstep(this.sim.playerCrouching);
    }

    const distToGranny = isGrannyActive(this.sim.enemyPreset)
      ? Math.hypot(this.sim.playerPos.x - this.sim.grannyPos.x, this.sim.playerPos.z - this.sim.grannyPos.z)
      : 99;
    const distToGrandpa = isGrandpaActive(this.sim.enemyPreset)
      ? Math.hypot(this.sim.playerPos.x - this.sim.grandpaPos.x, this.sim.playerPos.z - this.sim.grandpaPos.z)
      : 99;

    if (stepEvents.grannyStep) {
      this.audio.playGrannyStep(distToGranny);
    }
    if (stepEvents.grandpaStep) {
      this.audio.playGrandpaStep(distToGrandpa);
    }
    if (stepEvents.grannySpotted) {
      this.audio.playElderAlert('granny');
    } else if (stepEvents.grandpaSpotted) {
      this.audio.playElderAlert('grandpa');
    }

    if (stepEvents.caughtNow) {
      this.trauma = 1.0;
      this.audio.playScareSting();
    }

    if (prevPhase !== this.sim.phase) {
      this.emitHudSnapshot();
    }

    // Periodic eerie grandfather clock chime
    if (this.sim.phase === 'playing') {
      this.clockChimeTimer -= dt;
      if (this.clockChimeTimer <= 0) {
        this.clockChimeTimer = 32;
        this.audio.playClockChime();
      }
    }

    // Proximity heartbeat audio (nearest active elder)
    const minElderDist = Math.min(distToGranny, distToGrandpa);
    if (this.sim.phase === 'playing' && minElderDist < 10.5) {
      const intensity = 1 - minElderDist / 10.5;
      const interval = THREE.MathUtils.lerp(0.95, 0.38, intensity);
      this.heartbeatTimer += dt;
      if (this.heartbeatTimer >= interval) {
        this.heartbeatTimer = 0;
        this.audio.playHeartbeat(intensity);
      }
    }

    // 5. Update Camera Position
    const targetEyeY = this.sim.playerHiding
      ? 1.05
      : this.sim.playerCrouching
      ? 0.98
      : 1.62;
    const isMoving = !this.sim.playerHiding && (Math.abs(moveForward) > 0.05 || Math.abs(moveRight) > 0.05);
    if (isMoving && this.sim.phase === 'playing') {
      this.walkBobPhase += dt * (this.sim.playerCrouching ? 6.5 : 10.2);
    }
    const bobOffset = isMoving ? Math.sin(this.walkBobPhase) * (this.sim.playerCrouching ? 0.025 : 0.045) : 0;

    const damp = 1 - Math.exp(-16 * dt);
    if (this.sim.phase === 'caught') {
      const catcherPos = this.sim.caughtBy === 'grandpa' ? this.sim.grandpaPos : this.sim.grannyPos;
      this.camera.position.y = THREE.MathUtils.lerp(this.camera.position.y, 1.45, damp);
      _v3B.set(catcherPos.x, 1.45, catcherPos.z);
      this.camera.lookAt(_v3B);
      this.camera.rotation.z = Math.sin(timeSec * 42) * 0.14 * this.trauma;
    } else {
      this.camera.position.x = THREE.MathUtils.lerp(this.camera.position.x, this.sim.playerPos.x, damp);
      this.camera.position.z = THREE.MathUtils.lerp(this.camera.position.z, this.sim.playerPos.z, damp);
      this.camera.position.y = THREE.MathUtils.lerp(this.camera.position.y, targetEyeY + bobOffset, damp);

      this.trauma = Math.max(0, this.trauma - dt * 1.8);
      const shake = this.trauma * this.trauma * 0.08;
      this.camera.rotation.y = this.sim.playerYaw + (Math.random() - 0.5) * shake;
      this.camera.rotation.x = this.cameraPitch + (Math.random() - 0.5) * shake;
      this.camera.rotation.z = 0;
    }

    this.heldViewRoot.position.y = -0.26 + Math.sin(this.walkBobPhase * 0.5) * 0.012;
    this.heldViewRoot.position.x = 0.32 + Math.cos(this.walkBobPhase * 0.5) * 0.01;

    // 6. Sync Granny, Grandpa & Spider 3D models
    if (this.models) {
      const g = this.models.granny;
      if (g.root.visible) {
        g.root.position.set(this.sim.grannyPos.x, 0, this.sim.grannyPos.z);
        g.root.rotation.y = this.sim.grannyYaw;
        this.grannyContactShadow.position.set(this.sim.grannyPos.x, 0.015, this.sim.grannyPos.z);

        const gSpeed =
          this.sim.grannyBehavior === 'CHASE'
            ? 9.5
            : this.sim.grannyBehavior === 'INVESTIGATE'
            ? 6.0
            : this.sim.grannyBehavior === 'STUNNED'
            ? 0
            : 4.5;
        this.grannyWalkPhase += dt * gSpeed;
        updateElderPose(
          g,
          'granny',
          this.sim.grannyBehavior,
          this.grannyWalkPhase,
          timeSec,
          this.sim.grannyAttackWindup,
        );
      }

      const gp = this.models.grandpa;
      if (gp.root.visible) {
        gp.root.position.set(this.sim.grandpaPos.x, 0, this.sim.grandpaPos.z);
        gp.root.rotation.y = this.sim.grandpaYaw;
        this.grandpaContactShadow.position.set(this.sim.grandpaPos.x, 0.015, this.sim.grandpaPos.z);

        const gpSpeed =
          this.sim.grandpaBehavior === 'CHASE'
            ? 8.8
            : this.sim.grandpaBehavior === 'INVESTIGATE'
            ? 5.4
            : this.sim.grandpaBehavior === 'STUNNED'
            ? 0
            : 4.0;
        this.grandpaWalkPhase += dt * gpSpeed;
        updateElderPose(
          gp,
          'grandpa',
          this.sim.grandpaBehavior,
          this.grandpaWalkPhase,
          timeSec,
          this.sim.grandpaAttackWindup,
        );
      }

      const sp = this.models.spider;
      if (sp.root.visible) {
        sp.root.position.set(this.sim.spiderPos.x, 0, this.sim.spiderPos.z);
        sp.root.rotation.y = this.sim.spiderYaw;
        this.spiderContactShadow.position.set(this.sim.spiderPos.x, 0.015, this.sim.spiderPos.z);
        this.spiderContactShadow.visible = true;
        sp.mixer?.update(dt);
      } else {
        this.spiderContactShadow.visible = false;
      }
    }

    // 7. HUD sync
    this.currentPromptTarget = this.findClosestInteractable();
    const promptText = this.getPromptLabel(this.currentPromptTarget);
    const discreteKey = `${this.sim.playerCrouching}|${this.sim.playerHiding}|${this.sim.grannyBehavior}|${this.sim.grandpaBehavior}|${promptText || ''}`;
    this.hudSyncTimer += dt;
    if (discreteKey !== this.lastDiscreteStateKey || this.hudSyncTimer >= 0.1) {
      this.lastDiscreteStateKey = discreteKey;
      this.hudSyncTimer = 0;
      this.emitHudSnapshot();
    }
  }

  private emitHudSnapshot(): void {
    const grannyActive = isGrannyActive(this.sim.enemyPreset);
    const grandpaActive = isGrandpaActive(this.sim.enemyPreset);
    const grannyDist = grannyActive
      ? Math.hypot(this.sim.playerPos.x - this.sim.grannyPos.x, this.sim.playerPos.z - this.sim.grannyPos.z)
      : 99;
    const grandpaDist = grandpaActive
      ? Math.hypot(this.sim.playerPos.x - this.sim.grandpaPos.x, this.sim.playerPos.z - this.sim.grandpaPos.z)
      : 99;

    const snapshot: HudSnapshot = {
      phase: this.sim.phase,
      difficulty: this.sim.difficulty,
      enemyPreset: this.sim.enemyPreset,
      day: this.sim.day,
      maxDays: this.sim.maxDays,
      elapsedSeconds: this.sim.elapsedSeconds,
      heldItem: this.sim.heldItem,
      exitProgress: { ...this.sim.exitProgress },
      grannyActive,
      grannyState: this.sim.grannyBehavior,
      grannyDistance: grannyDist,
      grandpaActive,
      grandpaState: this.sim.grandpaBehavior,
      grandpaDistance: grandpaDist,
      caughtBy: this.sim.caughtBy,
      noiseLevel: this.sim.noiseLevel,
      isCrouching: this.sim.playerCrouching,
      isHiding: this.sim.playerHiding,
      currentRoom: getRoomAtWorld(this.sim.playerPos.x, this.sim.playerPos.z),
      promptText: this.getPromptLabel(this.currentPromptTarget),
      statusBanner: this.sim.statusBanner,
      muted: this.audio.isMuted(),
      pointerLocked: this.pointerLocked,
      modelsLoaded: this.models !== null,
    };
    this.onHudUpdate(snapshot);
  }

  public getHeldItemInfo(): { name: string; role: string; accent: string } | null {
    if (!this.sim.heldItem) return null;
    return ITEM_METADATA[this.sim.heldItem];
  }

  public dispose(): void {
    this.isDisposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.cleanupListeners();
    this.resizeObserver.disconnect();
    this.textures.dispose();
    this.audio.dispose();

    this.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.geometry?.dispose();
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        mats.forEach((m) => m?.dispose());
      }
    });

    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.mountEl) {
      this.mountEl.removeChild(this.renderer.domElement);
    }
  }
}
