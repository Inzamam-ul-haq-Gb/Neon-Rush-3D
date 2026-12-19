import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  AudioSettings,
  CarSpec,
  DifficultySpec,
  GameEventToast,
  HudSnapshot,
  LANE_CENTERS,
  LANE_COUNT,
  ROAD_WIDTH,
  RaceSummary,
  ScreenMode,
  TrackSpec,
} from './types';
import { SoundEngine } from './audio';
import { PlayerCarRig, TrafficKind, buildCoinMesh, buildPlayerCar, buildTrafficCar } from './carBuilder';
import { EnvironmentRig, buildTrackEnvironment } from './environmentBuilder';

export interface InputState {
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
  nitro: boolean;
}

interface TrafficEntity {
  mesh: THREE.Group;
  lane: number;
  x: number;
  z: number;
  speed: number;
  halfWidth: number;
  halfLength: number;
  nearMissed: boolean;
}

interface CoinEntity {
  mesh: THREE.Group;
  x: number;
  z: number;
  baseY: number;
  phase: number;
}

interface Particle {
  mesh: THREE.Mesh;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  scale: number;
}

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onGameOver: (summary: RaceSummary) => void;
  onToast: (toast: GameEventToast) => void;
  onReady: () => void;
  onContextLost: () => void;
}

// Reusable math helpers outside the render loop to prevent GC pressure
const _targetCamPos = new THREE.Vector3();
const _targetLookAt = new THREE.Vector3();
const _currentLookAt = new THREE.Vector3();
const _color = new THREE.Color();

function disposeObjectResources(object: THREE.Object3D): void {
  const geometries = new Set<THREE.BufferGeometry>();
  const materials = new Set<THREE.Material>();

  object.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return;
    geometries.add(child.geometry);
    if (Array.isArray(child.material)) {
      child.material.forEach((material) => materials.add(material));
    } else {
      materials.add(child.material);
    }
  });

  geometries.forEach((geometry) => geometry.dispose());
  materials.forEach((material) => material.dispose());
}

export class NeonRushEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private sound: SoundEngine;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private maxAnisotropy: number;

  private hemiLight: THREE.HemisphereLight;
  private keyLight: THREE.DirectionalLight;
  private rimLight: THREE.DirectionalLight;
  private environmentTarget: THREE.WebGLRenderTarget | null = null;

  private environment: EnvironmentRig | null = null;
  private playerCar: PlayerCarRig | null = null;
  private showroomRing: THREE.Mesh;

  private traffic: TrafficEntity[] = [];
  private coins: CoinEntity[] = [];
  private particles: Particle[] = [];
  private speedLines: THREE.LineSegments;
  private speedLinePositions: Float32Array;
  private speedLineSpeeds: Float32Array;

  private sharedParticleGeo = new THREE.BoxGeometry(0.18, 0.18, 0.42);
  private sharedSparkMat = new THREE.MeshBasicMaterial({ color: 0xffe44d });
  private sharedNitroMat = new THREE.MeshBasicMaterial({ color: 0x00e5ff });
  private sharedCrashMat = new THREE.MeshBasicMaterial({ color: 0xff3d9a });

  private screen: ScreenMode = 'menu';
  private currentCar: CarSpec;
  private currentColorOverride?: string;
  private currentTrack: TrackSpec;
  private currentDifficulty: DifficultySpec;

  private input: InputState = {
    left: false,
    right: false,
    up: false,
    down: false,
    nitro: false,
  };

  // Race state
  private playerX = 0;
  private playerVx = 0;
  private speed = 0;
  private maxSpeedKmhReached = 0;
  private distance = 0;
  private score = 0;
  private coinsRun = 0;
  private totalCoinsBank = 0;
  private nitro = 100;
  private nitroActive = false;
  private level = 1;
  private combo = 1;
  private comboTimer = 0;
  private nearMissCount = 0;
  private shieldTimer = 0;
  private countdownTimer = 0;
  private lastCountdownInt = 0;
  private hitShake = 0;
  private spawnTrafficTimer = 0;
  private spawnCoinTimer = 0;
  private wheelSpin = 0;
  private elapsed = 0;
  private hudEmitTimer = 0;
  private toastCounter = 1;
  private crashed = false;
  private crashTimer = 0;
  private inRaceSession = false;

  // Showroom camera orbit state
  private orbitYaw = 0.65;
  private orbitPitch = 0.24;
  private isDraggingOrbit = false;
  private lastPointerX = 0;

  private frameId = 0;
  private lastTime = 0;
  private disposed = false;

  private resizeObserver: ResizeObserver;

  constructor(
    container: HTMLElement,
    initialCar: CarSpec,
    initialColorOverride: string | undefined,
    initialTrack: TrackSpec,
    initialDifficulty: DifficultySpec,
    initialCoins: number,
    sound: SoundEngine,
    callbacks: EngineCallbacks,
  ) {
    this.container = container;
    this.currentCar = initialCar;
    this.currentColorOverride = initialColorOverride;
    this.currentTrack = initialTrack;
    this.currentDifficulty = initialDifficulty;
    this.totalCoinsBank = initialCoins;
    this.sound = sound;
    this.callbacks = callbacks;

    this.isSoftwareGl = NeonRushEngine.detectSoftwareWebGL();

    this.scene = new THREE.Scene();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(62, width / height, 0.1, 420);
    this.camera.position.set(5.5, 2.7, 6.2);
    _currentLookAt.set(0, 0.85, 0);
    this.camera.lookAt(_currentLookAt);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = initialTrack.exposure;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 0.5 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.setSize(width, height);
    this.maxAnisotropy = this.renderer.capabilities.getMaxAnisotropy();

    const canvas = this.renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    container.appendChild(canvas);

    canvas.addEventListener('webglcontextlost', this.handleContextLost, false);
    canvas.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);

    // Studio environment map for crisp metallic car clearcoat reflections
    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    const roomEnvironment = new RoomEnvironment();
    this.environmentTarget = pmremGenerator.fromScene(roomEnvironment, 0.04);
    this.scene.environment = this.environmentTarget.texture;
    roomEnvironment.dispose();
    pmremGenerator.dispose();

    // Balanced 3-point lighting rig
    this.hemiLight = new THREE.HemisphereLight(0x7c9cff, 0x2a1040, 1.15);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xd6ecff, 2.2);
    this.keyLight.position.set(16, 26, 18);
    this.keyLight.castShadow = !this.isSoftwareGl;
    this.keyLight.shadow.mapSize.width = 1024;
    this.keyLight.shadow.mapSize.height = 1024;
    this.keyLight.shadow.camera.near = 2;
    this.keyLight.shadow.camera.far = 90;
    this.keyLight.shadow.camera.left = -20;
    this.keyLight.shadow.camera.right = 20;
    this.keyLight.shadow.camera.top = 24;
    this.keyLight.shadow.camera.bottom = -24;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);

    this.rimLight = new THREE.DirectionalLight(0xff3d9a, 2.0);
    this.rimLight.position.set(-14, 12, -24);
    this.scene.add(this.rimLight);

    // Glowing showroom turntable ring beneath car in Menu/Garage
    this.showroomRing = new THREE.Mesh(
      new THREE.RingGeometry(2.85, 3.18, 48),
      new THREE.MeshBasicMaterial({
        color: 0x00e5ff,
        transparent: true,
        opacity: 0.78,
        side: THREE.DoubleSide,
      }),
    );
    this.showroomRing.rotation.x = -Math.PI / 2;
    this.showroomRing.position.set(0, 0.035, 0);
    this.scene.add(this.showroomRing);

    // High-speed streak lines (visible during fast driving & nitro)
    const lineCount = 48;
    this.speedLinePositions = new Float32Array(lineCount * 6);
    this.speedLineSpeeds = new Float32Array(lineCount);
    for (let i = 0; i < lineCount; i++) {
      this.resetSpeedLine(i, true);
    }
    const lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute('position', new THREE.BufferAttribute(this.speedLinePositions, 3));
    this.speedLines = new THREE.LineSegments(
      lineGeo,
      new THREE.LineBasicMaterial({
        color: 0x00e5ff,
        transparent: true,
        opacity: 0,
      }),
    );
    this.speedLines.frustumCulled = false;
    this.scene.add(this.speedLines);

    // Build initial track world & car
    this.loadTrack(initialTrack);
    this.loadPlayerCar(initialCar, initialColorOverride);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.resizeObserver = new ResizeObserver(this.handleResize);
    this.resizeObserver.observe(container);

    this.lastTime = performance.now();
    this.tick();
    this.callbacks.onReady();
  }

  private static detectSoftwareWebGL(): boolean {
    try {
      const probeCanvas = document.createElement('canvas');
      const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
      if (!gl) return true;
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    } catch {
      return false;
    }
  }

  private handleContextLost = (e: Event): void => {
    e.preventDefault();
    this.callbacks.onContextLost();
  };

  private handlePointerDown = (e: PointerEvent): void => {
    if (this.screen === 'garage' || this.screen === 'menu' || this.screen === 'tracks') {
      this.isDraggingOrbit = true;
      this.lastPointerX = e.clientX;
    }
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (!this.isDraggingOrbit) return;
    const dx = e.clientX - this.lastPointerX;
    this.lastPointerX = e.clientX;
    this.orbitYaw -= dx * 0.008;
  };

  private handlePointerUp = (): void => {
    this.isDraggingOrbit = false;
  };

  private handleResize = (): void => {
    if (this.disposed) return;
    const width = this.container.clientWidth || window.innerWidth;
    const height = this.container.clientHeight || window.innerHeight;
    if (width <= 0 || height <= 0) return;
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height);
  };

  public loadTrack(track: TrackSpec): void {
    this.currentTrack = track;
    if (this.environment) {
      this.environment.dispose();
    }
    this.environment = buildTrackEnvironment(track, this.scene, this.maxAnisotropy, this.isSoftwareGl);
    this.hemiLight.color.set(track.ambientSky);
    this.hemiLight.groundColor.set(track.ambientGround);
    this.keyLight.color.set(track.keyLightColor);
    this.keyLight.intensity = track.keyLightIntensity;
    this.rimLight.color.set(track.rimLightColor);
    this.rimLight.intensity = track.rimLightIntensity;
    this.renderer.toneMappingExposure = track.exposure;
    (this.showroomRing.material as THREE.MeshBasicMaterial).color.set(track.badgeColor);
  }

  public loadPlayerCar(car: CarSpec, colorOverride?: string): void {
    this.currentCar = car;
    this.currentColorOverride = colorOverride;
    if (this.playerCar) {
      this.scene.remove(this.playerCar.root);
      this.playerCar.dispose();
    }
    this.playerCar = buildPlayerCar(car, colorOverride);
    this.playerCar.root.position.set(this.playerX, 0, 0);
    this.scene.add(this.playerCar.root);
    (this.showroomRing.material as THREE.MeshBasicMaterial).color.set(colorOverride ?? car.primaryColor);
  }

  public setCarColor(hex: string): void {
    this.currentColorOverride = hex;
    if (this.playerCar) {
      this.playerCar.setColor(hex);
      (this.showroomRing.material as THREE.MeshBasicMaterial).color.set(hex);
    }
  }

  public setDifficulty(diff: DifficultySpec): void {
    this.currentDifficulty = diff;
  }

  public setTotalCoins(coins: number): void {
    this.totalCoinsBank = coins;
  }

  public setScreen(mode: ScreenMode): void {
    const prev = this.screen;
    this.screen = mode;
    const enteringShowroom = mode === 'menu' || mode === 'garage' || mode === 'tracks';
    const isFrozenSettings = mode === 'settings' && this.inRaceSession;
    this.showroomRing.visible = enteringShowroom || (mode === 'settings' && !this.inRaceSession);

    if (mode !== 'playing') {
      this.sound.setRaceActive(false);
    }
    if (mode === 'playing') {
      this.inRaceSession = true;
      this.sound.unlock();
      this.sound.setRaceActive(true);
    }
    if (enteringShowroom) {
      this.inRaceSession = false;
      this.clearEntities();
      this.playerX = 0;
      this.playerVx = 0;
      if (this.playerCar) {
        this.playerCar.root.position.set(0, 0, 0);
        this.playerCar.bodyGroup.rotation.set(0, 0, 0);
        this.playerCar.nitroFlames.forEach((f) => (f.visible = false));
        this.playerCar.nitroLight.intensity = 0;
        this.playerCar.shieldMesh.visible = false;
      }
      if (mode === 'garage') {
        this.orbitYaw = 0.58;
        this.orbitPitch = 0.22;
      }
    } else if (isFrozenSettings && prev === 'paused') {
      // Keep frozen race scene intact behind the Settings modal
      this.showroomRing.visible = false;
    }
  }

  public setInput(partial: Partial<InputState>): void {
    this.input = { ...this.input, ...partial };
  }

  public startRace(): void {
    this.sound.unlock();
    this.clearEntities();
    this.playerX = 0;
    this.playerVx = 0;
    this.speed = 18 * this.currentDifficulty.speedMultiplier;
    this.maxSpeedKmhReached = 0;
    this.distance = 0;
    this.score = 0;
    this.coinsRun = 0;
    this.nitro = 100;
    this.nitroActive = false;
    this.level = 1;
    this.combo = 1;
    this.comboTimer = 0;
    this.nearMissCount = 0;
    this.shieldTimer = 3.2;
    this.countdownTimer = 2.6;
    this.lastCountdownInt = 3;
    this.hitShake = 0;
    this.crashed = false;
    this.crashTimer = 0;
    this.spawnTrafficTimer = 0.6;
    this.spawnCoinTimer = 0.4;
    this.input = { left: false, right: false, up: false, down: false, nitro: false };

    if (this.playerCar) {
      this.playerCar.root.position.set(0, 0, 0);
      this.playerCar.root.rotation.set(0, 0, 0);
      this.playerCar.bodyGroup.rotation.set(0, 0, 0);
      this.playerCar.shieldMesh.visible = true;
    }

    // Seed an inviting opening row of coins and a couple distant traffic cars
    this.spawnCoinArc(LANE_CENTERS[1], -48, 5);
    this.spawnCoinArc(LANE_CENTERS[2], -95, 5);
    this.spawnTrafficWave(-115);

    this.setScreen('playing');
    this.sound.playCountdown(false);
    this.emitHud();
  }

  public updateAudioSettings(settings: AudioSettings): void {
    this.sound.setSettings(settings);
  }

  private clearEntities(): void {
    for (const t of this.traffic) {
      this.scene.remove(t.mesh);
      disposeObjectResources(t.mesh);
    }
    this.traffic = [];

    for (const c of this.coins) {
      this.scene.remove(c.mesh);
      disposeObjectResources(c.mesh);
    }
    this.coins = [];

    for (const p of this.particles) {
      this.scene.remove(p.mesh);
    }
    this.particles = [];
  }

  private resetSpeedLine(index: number, randomZ: boolean): void {
    const x = (Math.random() - 0.5) * 26;
    const y = 0.8 + Math.random() * 8;
    const z = randomZ ? -Math.random() * 90 : -80 - Math.random() * 25;
    const len = 4 + Math.random() * 6;
    const i6 = index * 6;
    this.speedLinePositions[i6] = x;
    this.speedLinePositions[i6 + 1] = y;
    this.speedLinePositions[i6 + 2] = z;
    this.speedLinePositions[i6 + 3] = x;
    this.speedLinePositions[i6 + 4] = y;
    this.speedLinePositions[i6 + 5] = z + len;
    this.speedLineSpeeds[index] = 1.0 + Math.random() * 0.7;
  }

  private spawnParticles(
    x: number,
    y: number,
    z: number,
    count: number,
    mat: THREE.MeshBasicMaterial,
    speedMag = 10,
    zBias = 0,
  ): void {
    for (let i = 0; i < count; i++) {
      if (this.particles.length > 80) {
        const oldest = this.particles.shift();
        if (oldest) this.scene.remove(oldest.mesh);
      }
      const mesh = new THREE.Mesh(this.sharedParticleGeo, mat);
      mesh.position.set(x, y, z);
      const scale = 0.6 + Math.random() * 0.9;
      mesh.scale.setScalar(scale);
      this.scene.add(mesh);
      this.particles.push({
        mesh,
        vx: (Math.random() - 0.5) * speedMag,
        vy: 1.5 + Math.random() * speedMag * 0.7,
        vz: (Math.random() - 0.5) * speedMag + zBias,
        life: 0,
        maxLife: 0.32 + Math.random() * 0.38,
        scale,
      });
    }
  }

  private spawnCoinArc(laneX: number, startZ: number, count: number): void {
    for (let i = 0; i < count; i++) {
      const mesh = buildCoinMesh();
      const z = startZ - i * 4.4;
      mesh.position.set(laneX, 1.05, z);
      this.scene.add(mesh);
      this.coins.push({
        mesh,
        x: laneX,
        z,
        baseY: 1.05,
        phase: i * 0.5,
      });
    }
  }

  private spawnTrafficWave(zPos: number): void {
    // Always guarantee at least 1 completely open lane for fair arcade flow
    const maxBlock = Math.min(
      LANE_COUNT - 1,
      this.level >= 4 ? 3 : this.level >= 2 && Math.random() < 0.65 ? 2 : 1 + (Math.random() < 0.35 ? 1 : 0),
    );
    const lanes = [0, 1, 2, 3];
    // Fisher-Yates shuffle
    for (let i = lanes.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = lanes[i];
      lanes[i] = lanes[j];
      lanes[j] = tmp;
    }

    const kinds: TrafficKind[] = ['sedan', 'coupe', 'suv', 'van'];
    let spawned = 0;
    for (let k = 0; k < maxBlock; k++) {
      const lane = lanes[k];
      const x = LANE_CENTERS[lane];
      // Avoid overlapping existing traffic in the same lane
      const tooClose = this.traffic.some((t) => t.lane === lane && Math.abs(t.z - zPos) < 22);
      if (tooClose) continue;

      const kind = kinds[Math.floor(Math.random() * kinds.length)];
      const mesh = buildTrafficCar(kind);
      const staggerZ = zPos - Math.random() * 14;
      mesh.position.set(x, 0, staggerZ);
      this.scene.add(mesh);

      const speedBase = 16 + Math.random() * 11 + this.level * 1.4;
      this.traffic.push({
        mesh,
        lane,
        x,
        z: staggerZ,
        speed: speedBase * this.currentDifficulty.speedMultiplier,
        halfWidth: (mesh.userData.halfWidth as number) ?? 0.9,
        halfLength: (mesh.userData.halfLength as number) ?? 2.1,
        nearMissed: false,
      });
      spawned++;
    }

    // Occasionally drop coins in an open lane beside the wave
    if (spawned > 0 && Math.random() < 0.55) {
      const freeLane = lanes[lanes.length - 1];
      this.spawnCoinArc(LANE_CENTERS[freeLane], zPos - 4, 4);
    }
  }

  private pushToast(label: string, color: string): void {
    this.callbacks.onToast({
      id: this.toastCounter++,
      label,
      color,
    });
  }

  private tick = (): void => {
    if (this.disposed) return;

    const now = performance.now();
    const rawDelta = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const delta = Math.min(rawDelta, 0.1);
    const stepCount = Math.max(1, Math.ceil(delta / 0.05));
    const stepDelta = delta / stepCount;

    for (let step = 0; step < stepCount; step++) {
      this.elapsed += stepDelta;

      if (this.screen === 'playing') {
        this.updateRace(stepDelta);
      } else if (this.screen === 'gameover') {
        this.updateParticles(stepDelta);
        this.updateCameraShake(stepDelta);
      } else if (this.screen !== 'paused' && !(this.screen === 'settings' && this.inRaceSession)) {
        this.updateShowroom(stepDelta);
      }
    }

    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private afterDraw(cb: () => void): void {
    this.frameId = window.setTimeout(cb, 50);
  }

  private updateShowroom(delta: number): void {
    if (!this.isDraggingOrbit) {
      this.orbitYaw += delta * 0.28;
    }

    const radius = this.screen === 'garage' ? 5.9 : 6.8;
    const lookOffsetX = this.screen === 'menu' ? -0.9 : 0;
    const lookOffsetY = this.screen === 'garage' ? 0.65 : 0.85;

    _targetCamPos.set(
      Math.sin(this.orbitYaw) * radius,
      2.2 + Math.sin(this.orbitPitch) * 2.1,
      Math.cos(this.orbitYaw) * radius,
    );
    _targetLookAt.set(lookOffsetX, lookOffsetY, 0);

    const k = 1 - Math.exp(-5 * delta);
    this.camera.position.lerp(_targetCamPos, k);
    _currentLookAt.lerp(_targetLookAt, k);
    this.camera.lookAt(_currentLookAt);
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 52, 4, delta);
    this.camera.updateProjectionMatrix();

    // Gentle living world scroll in menu background
    if (this.environment) {
      this.environment.update(delta, 10, this.elapsed);
    }

    if (this.playerCar) {
      this.playerCar.bodyGroup.position.y = Math.sin(this.elapsed * 2.2) * 0.025;
      this.playerCar.wheels.forEach((w) => {
        w.rotation.x -= delta * 3.5;
      });
    }

    // Subtle showroom ring rotation / scale pulse
    this.showroomRing.rotation.z += delta * 0.6;
    const s = 1 + Math.sin(this.elapsed * 2.4) * 0.03;
    this.showroomRing.scale.set(s, s, 1);
  }

  private updateRace(delta: number): void {
    if (this.crashed) {
      this.crashTimer -= delta;
      this.speed = THREE.MathUtils.damp(this.speed, 0, 5, delta);
      this.updateParticles(delta);
      this.updateCameraShake(delta);
      this.sound.updateEngine(0, false, true);
      if (this.playerCar) {
        this.playerCar.bodyGroup.rotation.z = THREE.MathUtils.damp(
          this.playerCar.bodyGroup.rotation.z,
          0.18,
          6,
          delta,
        );
      }
      if (this.crashTimer <= 0) {
        this.finalizeGameOver();
      }
      return;
    }

    // Countdown sequence (3, 2, 1, GO!)
    if (this.countdownTimer > 0) {
      this.countdownTimer -= delta;
      const num = Math.ceil(this.countdownTimer);
      if (num < this.lastCountdownInt && num >= 1) {
        this.lastCountdownInt = num;
        this.sound.playCountdown(false);
      }
      if (this.countdownTimer <= 0) {
        this.countdownTimer = 0;
        this.sound.playCountdown(true);
        this.pushToast('GO!', '#00E5FF');
      }
    }

    // Level scales naturally with distance
    const targetLevel = Math.min(12, 1 + Math.floor(this.distance / 420));
    if (targetLevel > this.level) {
      this.level = targetLevel;
      this.sound.playLevelUp();
      this.pushToast(`LEVEL ${this.level}`, '#FFE44D');
      this.nitro = Math.min(100, this.nitro + 22);
    }

    // Shield fade timer
    if (this.shieldTimer > 0) {
      this.shieldTimer -= delta;
      if (this.playerCar) {
        this.playerCar.shieldMesh.visible = true;
        this.playerCar.shieldMesh.rotation.y += delta * 2.5;
        const sm = this.playerCar.shieldMesh.material as THREE.MeshBasicMaterial;
        sm.opacity = this.shieldTimer < 0.8 ? (Math.sin(this.elapsed * 22) * 0.1 + 0.12) : 0.18;
      }
    } else if (this.playerCar) {
      this.playerCar.shieldMesh.visible = false;
    }

    // Combo decay
    if (this.comboTimer > 0) {
      this.comboTimer -= delta;
      if (this.comboTimer <= 0) {
        this.combo = 1;
      }
    }

    // Nitro logic
    const canRace = this.countdownTimer <= 0.15;
    const wantsNitro = canRace && this.input.nitro && this.nitro > 2;
    this.nitroActive = wantsNitro;
    if (this.nitroActive) {
      this.nitro = Math.max(0, this.nitro - (26 / (this.currentCar.nitroCapacity / 100)) * delta);
    } else {
      // Gentle passive recharge when driving fast
      this.nitro = Math.min(100, this.nitro + 5.2 * delta);
    }

    // Speed control (auto-cruise rises with level; Up accelerates harder; Down brakes)
    const diffMult = this.currentDifficulty.speedMultiplier;
    const levelSpeedBoost = (this.level - 1) * 2.8;
    const cruiseSpeed = (34 + levelSpeedBoost) * diffMult;
    const maxAllowedSpeed = (this.currentCar.maxSpeed + levelSpeedBoost * 0.65) * diffMult * (this.nitroActive ? this.currentCar.nitroPower : 1);

    if (!canRace) {
      this.speed = THREE.MathUtils.damp(this.speed, 16 * diffMult, 3, delta);
    } else if (this.nitroActive) {
      this.speed = THREE.MathUtils.damp(this.speed, maxAllowedSpeed, 4.2, delta);
    } else if (this.input.up) {
      this.speed = Math.min(maxAllowedSpeed, this.speed + this.currentCar.acceleration * delta);
    } else if (this.input.down) {
      this.speed = Math.max(15 * diffMult, this.speed - 48 * delta);
    } else {
      this.speed = THREE.MathUtils.damp(this.speed, cruiseSpeed, 1.8, delta);
    }

    const speedKmh = Math.round(this.speed * 3.15);
    if (speedKmh > this.maxSpeedKmhReached) this.maxSpeedKmhReached = speedKmh;

    // Steering physics with silky banking
    const steerInput = (this.input.right ? 1 : 0) - (this.input.left ? 1 : 0);
    const maxSteerX = ROAD_WIDTH / 2 - 1.25;
    const targetVx = steerInput * this.currentCar.handling * (this.nitroActive ? 1.12 : 1.0);
    this.playerVx = THREE.MathUtils.damp(this.playerVx, targetVx, 11, delta);
    this.playerX += this.playerVx * delta;

    // Soft guardrail bounce
    if (this.playerX < -maxSteerX) {
      this.playerX = -maxSteerX;
      this.playerVx = Math.max(0, this.playerVx * -0.2);
    } else if (this.playerX > maxSteerX) {
      this.playerX = maxSteerX;
      this.playerVx = Math.min(0, this.playerVx * -0.2);
    }

    // Distance & score accumulation
    this.distance += this.speed * delta * 0.65;
    if (canRace) {
      const scoreRate = (this.speed * 0.42 + (this.nitroActive ? 18 : 0)) * this.currentDifficulty.scoreMultiplier * this.currentTrack.speedBonus;
      this.score += scoreRate * delta;
    }

    // Animate player car mesh
    if (this.playerCar) {
      this.playerCar.root.position.set(this.playerX, 0, 0);
      const roll = -this.playerVx * 0.011;
      const yaw = -this.playerVx * 0.016;
      this.playerCar.bodyGroup.rotation.z = THREE.MathUtils.damp(this.playerCar.bodyGroup.rotation.z, roll, 12, delta);
      this.playerCar.bodyGroup.rotation.y = THREE.MathUtils.damp(this.playerCar.bodyGroup.rotation.y, yaw, 12, delta);
      this.playerCar.bodyGroup.position.y = Math.sin(this.elapsed * 18) * 0.012 + (this.nitroActive ? 0.03 : 0);

      // Wheels spin & front wheels turn
      this.wheelSpin += this.speed * delta * 1.1;
      this.playerCar.wheels.forEach((w) => {
        w.rotation.x = -this.wheelSpin;
      });
      this.playerCar.frontWheelPivots.forEach((p) => {
        p.rotation.y = THREE.MathUtils.damp(p.rotation.y, -steerInput * 0.34, 14, delta);
      });

      // Brake lights glow bright when braking
      this.playerCar.brakeLights.forEach((mat) => {
        mat.emissiveIntensity = this.input.down ? 4.2 : 1.7;
      });

      // Nitro exhaust flames + dynamic particles
      this.playerCar.nitroFlames.forEach((f) => {
        f.visible = this.nitroActive;
        if (this.nitroActive) {
          const flicker = 0.85 + Math.random() * 0.75;
          f.scale.set(0.95 + Math.random() * 0.25, 0.95 + Math.random() * 0.25, flicker);
        }
      });
      this.playerCar.nitroLight.intensity = this.nitroActive ? 3.8 + Math.random() * 1.4 : 0;

      if (this.nitroActive && Math.random() < 0.85) {
        this.spawnParticles(this.playerX + (Math.random() - 0.5) * 1.1, 0.32, 2.55, 2, this.sharedNitroMat, 3.5, 18);
      }
    }

    // Update environment scrolling
    if (this.environment) {
      this.environment.update(delta, this.speed, this.elapsed);
    }

    // Spawn traffic & coins dynamically
    if (canRace) {
      this.spawnTrafficTimer -= delta;
      if (this.spawnTrafficTimer <= 0) {
        this.spawnTrafficWave(-155);
        const density = this.currentDifficulty.trafficDensity;
        const interval = Math.max(0.75, 1.85 / density - this.level * 0.065);
        this.spawnTrafficTimer = interval + Math.random() * 0.45;
      }

      this.spawnCoinTimer -= delta;
      if (this.spawnCoinTimer <= 0) {
        const lane = Math.floor(Math.random() * LANE_COUNT);
        this.spawnCoinArc(LANE_CENTERS[lane], -145, 4 + Math.floor(Math.random() * 3));
        this.spawnCoinTimer = 2.1 + Math.random() * 1.2;
      }
    }

    // Update traffic & collision / near-miss detection
    const playerHalfW = 0.92;
    const playerHalfL = 2.05;
    for (let i = this.traffic.length - 1; i >= 0; i--) {
      const t = this.traffic[i];
      const relSpeed = this.speed - t.speed;
      t.z += relSpeed * delta;
      t.mesh.position.z = t.z;

      const dx = Math.abs(this.playerX - t.x);
      const dz = Math.abs(t.z);

      // Collision check
      if (dx < playerHalfW + t.halfWidth - 0.16 && dz < playerHalfL + t.halfLength - 0.25) {
        if (this.shieldTimer > 0) {
          // Bounce away safely during opening shield
          t.z -= 18;
          this.spawnParticles(t.x, 0.9, t.z + 12, 8, this.sharedNitroMat, 9, 4);
        } else {
          this.triggerCrash(t.x, t.z);
          return;
        }
      } else if (!t.nearMissed && t.z > 2.2 && t.z < 5.2 && dx < playerHalfW + t.halfWidth + 1.15) {
        // Exciting near-miss bonus!
        t.nearMissed = true;
        this.nearMissCount++;
        this.combo = Math.min(8, this.combo + 1);
        this.comboTimer = 4.2;
        const bonus = 100 * this.combo;
        this.score += bonus;
        this.nitro = Math.min(100, this.nitro + 12);
        this.sound.playNearMiss();
        this.pushToast(`NEAR MISS +${bonus}`, '#00E5FF');
      }

      if (t.z > 32 || t.z < -260) {
        this.scene.remove(t.mesh);
        disposeObjectResources(t.mesh);
        this.traffic.splice(i, 1);
      }
    }

    // Update coins & pickup detection
    for (let i = this.coins.length - 1; i >= 0; i--) {
      const c = this.coins[i];
      c.z += this.speed * delta;
      c.mesh.position.z = c.z;
      c.mesh.position.y = c.baseY + Math.sin(this.elapsed * 4.5 + c.phase) * 0.18;
      c.mesh.rotation.y += delta * 3.8;

      const dx = Math.abs(this.playerX - c.x);
      const dz = Math.abs(c.z);
      if (dx < 1.75 && dz < 2.55) {
        this.coinsRun++;
        this.totalCoinsBank++;
        this.score += 50 * this.combo;
        this.nitro = Math.min(100, this.nitro + 6);
        this.comboTimer = 3.5;
        this.sound.playCoin(this.combo);
        this.spawnParticles(c.x, 1.0, c.z, 7, this.sharedSparkMat, 7.5, -2);
        this.scene.remove(c.mesh);
        disposeObjectResources(c.mesh);
        this.coins.splice(i, 1);
        continue;
      }

      if (c.z > 22) {
        this.scene.remove(c.mesh);
        disposeObjectResources(c.mesh);
        this.coins.splice(i, 1);
      }
    }

    // Update speed streak lines
    const lineAttr = this.speedLines.geometry.getAttribute('position') as THREE.BufferAttribute;
    const lineMat = this.speedLines.material as THREE.LineBasicMaterial;
    const targetOpacity = this.nitroActive ? 0.62 : Math.max(0, (this.speed - 44) / 55) * 0.28;
    lineMat.opacity = THREE.MathUtils.damp(lineMat.opacity, targetOpacity, 6, delta);
    _color.set(this.nitroActive ? '#00E5FF' : '#FFFFFF');
    lineMat.color.copy(_color);

    const lineCount = this.speedLineSpeeds.length;
    for (let i = 0; i < lineCount; i++) {
      const i6 = i * 6;
      const move = this.speed * delta * (this.nitroActive ? 1.8 : 1.2) * this.speedLineSpeeds[i];
      this.speedLinePositions[i6 + 2] += move;
      this.speedLinePositions[i6 + 5] += move;
      if (this.speedLinePositions[i6 + 2] > 18) {
        this.resetSpeedLine(i, false);
      }
    }
    lineAttr.needsUpdate = true;

    this.updateParticles(delta);

    // Smooth chase camera with speed FOV boost and banking tilt
    const shakeX = this.hitShake > 0 ? (Math.random() - 0.5) * this.hitShake : 0;
    const shakeY = this.hitShake > 0 ? (Math.random() - 0.5) * this.hitShake : 0;
    this.hitShake = Math.max(0, this.hitShake - delta * 2.4);
    const nitroShake = this.nitroActive ? (Math.random() - 0.5) * 0.08 : 0;

    _targetCamPos.set(
      this.playerX * 0.72 + shakeX + nitroShake,
      4.15 + (this.nitroActive ? -0.25 : 0) + shakeY,
      8.8 + (this.nitroActive ? 0.55 : 0),
    );
    _targetLookAt.set(this.playerX * 0.55, 1.15, -14);

    const camK = 1 - Math.exp(-8.5 * delta);
    this.camera.position.lerp(_targetCamPos, camK);
    _currentLookAt.lerp(_targetLookAt, camK);
    this.camera.lookAt(_currentLookAt);

    // Dynamic FOV widening during high speed & nitro
    const targetFov = 60 + Math.min(20, (this.speed - 25) * 0.25) + (this.nitroActive ? 9 : 0);
    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 5.5, delta);
    this.camera.updateProjectionMatrix();

    // Update engine synth audio
    this.sound.updateEngine(this.speed / this.currentCar.maxSpeed, this.nitroActive, this.input.down);

    // Emit throttled HUD snapshot to React
    this.hudEmitTimer += delta;
    if (this.hudEmitTimer >= 0.05) {
      this.hudEmitTimer = 0;
      this.emitHud();
    }
  }

  private updateParticles(delta: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += delta;
      if (p.life >= p.maxLife) {
        this.scene.remove(p.mesh);
        this.particles.splice(i, 1);
        continue;
      }
      p.vy -= 14 * delta;
      p.mesh.position.x += p.vx * delta;
      p.mesh.position.y += p.vy * delta;
      p.mesh.position.z += p.vz * delta;
      p.mesh.rotation.x += delta * 8;
      p.mesh.rotation.y += delta * 6;
      const t = 1 - p.life / p.maxLife;
      p.mesh.scale.setScalar(p.scale * t);
    }
  }

  private updateCameraShake(delta: number): void {
    if (this.hitShake > 0) {
      this.camera.position.x += (Math.random() - 0.5) * this.hitShake;
      this.camera.position.y += (Math.random() - 0.5) * this.hitShake;
      this.hitShake = Math.max(0, this.hitShake - delta * 2.2);
    }
  }

  private triggerCrash(hitX: number, hitZ: number): void {
    this.crashed = true;
    this.crashTimer = 0.72;
    this.hitShake = 0.95;
    this.nitroActive = false;
    this.sound.playCollision();
    this.spawnParticles(hitX, 0.9, hitZ, 26, this.sharedCrashMat, 14, -4);
    this.spawnParticles(this.playerX, 0.8, 0, 20, this.sharedSparkMat, 12, 4);
    if (this.playerCar) {
      this.playerCar.nitroFlames.forEach((f) => (f.visible = false));
      this.playerCar.nitroLight.intensity = 0;
    }
    this.emitHud();
  }

  private finalizeGameOver(): void {
    this.sound.setRaceActive(false);
    this.inRaceSession = false;
    this.screen = 'gameover';
    this.callbacks.onGameOver({
      score: Math.floor(this.score),
      distanceMeters: Math.floor(this.distance),
      coinsCollected: this.coinsRun,
      maxSpeedKmh: this.maxSpeedKmhReached,
      nearMisses: this.nearMissCount,
      levelReached: this.level,
      isNewBest: false, // Filled by App comparing saved progress
      trackBest: 0,
      trackId: this.currentTrack.id,
      difficulty: this.currentDifficulty.id,
    });
  }

  private emitHud(): void {
    this.callbacks.onHudUpdate({
      speedKmh: Math.round(this.speed * 3.15),
      maxSpeedKmh: Math.round(this.currentCar.maxSpeed * this.currentDifficulty.speedMultiplier * this.currentCar.nitroPower * 3.15),
      distanceMeters: Math.floor(this.distance),
      score: Math.floor(this.score),
      coinsRun: this.coinsRun,
      totalCoins: this.totalCoinsBank,
      nitro: Math.round(this.nitro),
      nitroActive: this.nitroActive,
      level: this.level,
      combo: this.combo,
      nearMissCount: this.nearMissCount,
      shieldActive: this.shieldTimer > 0,
      countdown: this.countdownTimer > 0 ? Math.ceil(this.countdownTimer) : 0,
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.resizeObserver.disconnect();
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.removeEventListener('pointerdown', this.handlePointerDown);

    this.clearEntities();
    if (this.environment) this.environment.dispose();
    if (this.playerCar) this.playerCar.dispose();
    this.sharedParticleGeo.dispose();
    this.sharedSparkMat.dispose();
    this.sharedNitroMat.dispose();
    this.sharedCrashMat.dispose();
    this.showroomRing.geometry.dispose();
    (this.showroomRing.material as THREE.Material).dispose();
    this.speedLines.geometry.dispose();
    (this.speedLines.material as THREE.Material).dispose();

    this.environmentTarget?.dispose();
    this.environmentTarget = null;
    this.scene.environment = null;
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
