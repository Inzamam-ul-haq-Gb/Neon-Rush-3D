import * as THREE from 'three';
import { CarSpec } from './types';
import { createContactShadowTexture, createUnderglowTexture } from './textures';

export interface PlayerCarRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  wheels: THREE.Object3D[];
  frontWheelPivots: THREE.Object3D[];
  brakeLights: THREE.MeshStandardMaterial[];
  nitroFlames: THREE.Mesh[];
  nitroLight: THREE.PointLight;
  paintMaterials: THREE.MeshPhysicalMaterial[];
  underglowMesh: THREE.Mesh;
  shieldMesh: THREE.Mesh;
  setColor: (hex: string) => void;
  dispose: () => void;
}

let sharedShadowTex: THREE.CanvasTexture | null = null;
function getShadowTexture(): THREE.CanvasTexture {
  if (!sharedShadowTex) sharedShadowTex = createContactShadowTexture();
  return sharedShadowTex;
}

function buildSideProfileShape(style: CarSpec['bodyStyle']): THREE.Shape {
  const s = new THREE.Shape();
  // Profile lies in (x = z along car length, y = height) before rotating to align front toward -Z
  if (style === 'viper') {
    s.moveTo(-2.25, 0.24);
    s.lineTo(-2.3, 0.44);
    s.lineTo(-1.55, 0.62);
    s.lineTo(-0.5, 0.72);
    s.lineTo(0.25, 1.12);
    s.lineTo(1.25, 1.12);
    s.lineTo(1.95, 0.78);
    s.lineTo(2.3, 0.68);
    s.lineTo(2.3, 0.26);
    s.lineTo(-2.25, 0.24);
  } else if (style === 'solar') {
    s.moveTo(-2.3, 0.22);
    s.lineTo(-2.34, 0.46);
    s.lineTo(-1.35, 0.68);
    s.lineTo(-0.45, 0.8);
    s.lineTo(0.18, 1.15);
    s.lineTo(1.38, 1.13);
    s.lineTo(2.1, 0.82);
    s.lineTo(2.36, 0.64);
    s.lineTo(2.32, 0.24);
    s.lineTo(-2.3, 0.22);
  } else if (style === 'phantom') {
    s.moveTo(-2.18, 0.24);
    s.lineTo(-2.22, 0.5);
    s.lineTo(-1.3, 0.7);
    s.lineTo(-0.6, 1.16);
    s.lineTo(0.85, 1.18);
    s.lineTo(1.78, 0.82);
    s.lineTo(2.22, 0.72);
    s.lineTo(2.22, 0.26);
    s.lineTo(-2.18, 0.24);
  } else {
    // apex
    s.moveTo(-2.15, 0.24);
    s.lineTo(-2.18, 0.48);
    s.lineTo(-1.35, 0.68);
    s.lineTo(-0.55, 1.14);
    s.lineTo(0.9, 1.15);
    s.lineTo(1.82, 0.78);
    s.lineTo(2.18, 0.68);
    s.lineTo(2.18, 0.26);
    s.lineTo(-2.15, 0.24);
  }
  return s;
}

function createWheelMesh(rimColor: string, radius = 0.36, width = 0.29): THREE.Group {
  const wheel = new THREE.Group();

  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x161926,
    roughness: 0.85,
    metalness: 0.08,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(rimColor),
    roughness: 0.22,
    metalness: 0.88,
  });
  const caliperMat = new THREE.MeshStandardMaterial({
    color: 0xff3d9a,
    roughness: 0.35,
    metalness: 0.45,
    emissive: 0x44081e,
    emissiveIntensity: 0.4,
  });

  // Tire cylinder (aligned along X axis)
  const tireGeo = new THREE.CylinderGeometry(radius, radius, width, 20);
  tireGeo.rotateZ(Math.PI / 2);
  const tire = new THREE.Mesh(tireGeo, tireMat);
  tire.castShadow = true;
  wheel.add(tire);

  // Outer rim barrel
  const rimGeo = new THREE.CylinderGeometry(radius * 0.68, radius * 0.68, width + 0.015, 16);
  rimGeo.rotateZ(Math.PI / 2);
  const rim = new THREE.Mesh(rimGeo, rimMat);
  wheel.add(rim);

  // Dark inner recess
  const recessGeo = new THREE.CylinderGeometry(radius * 0.56, radius * 0.56, width + 0.02, 16);
  recessGeo.rotateZ(Math.PI / 2);
  const recess = new THREE.Mesh(recessGeo, new THREE.MeshStandardMaterial({ color: 0x0b0d17, roughness: 0.6, metalness: 0.4 }));
  wheel.add(recess);

  // 5 spoke bars so spinning reads crisply
  const spokeGeo = new THREE.BoxGeometry(width + 0.03, radius * 1.12, 0.065);
  for (let i = 0; i < 3; i++) {
    const spoke = new THREE.Mesh(spokeGeo, rimMat);
    spoke.rotation.x = (i * Math.PI) / 3;
    wheel.add(spoke);
  }

  // Hub cap
  const hubGeo = new THREE.CylinderGeometry(0.08, 0.08, width + 0.045, 10);
  hubGeo.rotateZ(Math.PI / 2);
  const hub = new THREE.Mesh(hubGeo, caliperMat);
  wheel.add(hub);

  return wheel;
}

export function buildPlayerCar(spec: CarSpec, colorOverride?: string): PlayerCarRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const mainColor = colorOverride ?? spec.primaryColor;
  const paintMaterials: THREE.MeshPhysicalMaterial[] = [];

  const bodyMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(mainColor),
    metalness: 0.65,
    roughness: 0.22,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
  });
  paintMaterials.push(bodyMat);

  const trimMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(spec.accentColor === '#10152E' ? '#131932' : spec.accentColor),
    roughness: 0.45,
    metalness: 0.5,
  });

  const darkCarbonMat = new THREE.MeshStandardMaterial({
    color: 0x101322,
    roughness: 0.52,
    metalness: 0.35,
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x0d1a33,
    roughness: 0.08,
    metalness: 0.15,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    transparent: true,
    opacity: 0.88,
  });

  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xcff8ff,
    emissiveIntensity: 2.2,
    roughness: 0.1,
  });

  const brakeMat = new THREE.MeshStandardMaterial({
    color: 0xff2a6d,
    emissive: 0xff1e56,
    emissiveIntensity: 1.8,
    roughness: 0.18,
  });
  const brakeLights: THREE.MeshStandardMaterial[] = [brakeMat];

  const neonAccentMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(spec.underglowColor),
    emissive: new THREE.Color(spec.underglowColor),
    emissiveIntensity: 1.6,
    roughness: 0.2,
  });

  // 1. Primary sculpted chassis extrusion (front faces -Z)
  const profile = buildSideProfileShape(spec.bodyStyle);
  const chassisWidth = spec.bodyStyle === 'phantom' ? 1.86 : 1.76;
  const chassisGeo = new THREE.ExtrudeGeometry(profile, {
    depth: chassisWidth,
    bevelEnabled: true,
    bevelThickness: 0.14,
    bevelSize: 0.09,
    bevelSegments: 3,
  });
  chassisGeo.translate(0, 0, -chassisWidth / 2);
  chassisGeo.rotateY(Math.PI / 2);
  // After rotateY(+PI/2): original X becomes -Z, so -2.2 is at +Z (front/back swap), so rotate PI to face -Z.
  chassisGeo.rotateY(Math.PI);

  const chassis = new THREE.Mesh(chassisGeo, bodyMat);
  chassis.castShadow = true;
  chassis.receiveShadow = true;
  bodyGroup.add(chassis);

  // 2. Sculpted wide fenders (wheel arches)
  const fenderGeo = new THREE.BoxGeometry(0.28, 0.36, 1.05);
  const fenderPositions: [number, number, number][] = [
    [-0.95, 0.44, -1.32],
    [0.95, 0.44, -1.32],
    [-0.98, 0.46, 1.3],
    [0.98, 0.46, 1.3],
  ];
  fenderPositions.forEach(([x, y, z]) => {
    const f = new THREE.Mesh(fenderGeo, bodyMat);
    f.position.set(x, y, z);
    f.castShadow = true;
    bodyGroup.add(f);
  });

  // 3. Lower carbon splitter, side skirts & rear diffuser
  const splitter = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.1, 0.56), darkCarbonMat);
  splitter.position.set(0, 0.2, -2.14);
  bodyGroup.add(splitter);

  const skirtGeo = new THREE.BoxGeometry(0.18, 0.14, 2.35);
  const leftSkirt = new THREE.Mesh(skirtGeo, darkCarbonMat);
  leftSkirt.position.set(-0.98, 0.24, 0.0);
  const rightSkirt = new THREE.Mesh(skirtGeo, darkCarbonMat);
  rightSkirt.position.set(0.98, 0.24, 0.0);
  bodyGroup.add(leftSkirt, rightSkirt);

  const skirtGlowGeo = new THREE.BoxGeometry(0.05, 0.05, 2.25);
  const leftGlow = new THREE.Mesh(skirtGlowGeo, neonAccentMat);
  leftGlow.position.set(-1.06, 0.22, 0.0);
  const rightGlow = new THREE.Mesh(skirtGlowGeo, neonAccentMat);
  rightGlow.position.set(1.06, 0.22, 0.0);
  bodyGroup.add(leftGlow, rightGlow);

  const diffuser = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.24, 0.34), darkCarbonMat);
  diffuser.position.set(0, 0.3, 2.18);
  bodyGroup.add(diffuser);

  // 4. Tinted cockpit canopy + windshield
  const canopyGeo = new THREE.BoxGeometry(1.52, 0.44, 1.82);
  const canopy = new THREE.Mesh(canopyGeo, glassMat);
  canopy.position.set(0, 0.96, 0.08);
  canopy.scale.set(1, 1, 1);
  bodyGroup.add(canopy);

  // Sloped windshield panel
  const wsGeo = new THREE.BoxGeometry(1.48, 0.06, 0.96);
  const windshield = new THREE.Mesh(wsGeo, glassMat);
  windshield.position.set(0, 0.92, -0.78);
  windshield.rotation.x = 0.56;
  bodyGroup.add(windshield);

  // Roof center cap (painted)
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.09, 1.18), bodyMat);
  roof.position.set(0, 1.2, 0.12);
  roof.castShadow = true;
  bodyGroup.add(roof);

  // Center racing stripe across hood & roof
  const stripeMat = new THREE.MeshStandardMaterial({
    color: spec.bodyStyle === 'phantom' ? 0xffe44d : 0xffffff,
    roughness: 0.3,
    metalness: 0.4,
    emissive: spec.bodyStyle === 'phantom' ? 0x554200 : 0x000000,
    emissiveIntensity: 0.3,
  });
  const hoodStripe = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.04, 1.35), stripeMat);
  hoodStripe.position.set(0, 0.69, -1.42);
  hoodStripe.rotation.x = 0.14;
  bodyGroup.add(hoodStripe);

  // Side mirrors
  const mirrorGeo = new THREE.BoxGeometry(0.22, 0.09, 0.18);
  const mirrorL = new THREE.Mesh(mirrorGeo, trimMat);
  mirrorL.position.set(-0.96, 0.84, -0.58);
  const mirrorR = new THREE.Mesh(mirrorGeo, trimMat);
  mirrorR.position.set(0.96, 0.84, -0.58);
  bodyGroup.add(mirrorL, mirrorR);

  // 5. Rear Spoiler Wing (distinct style per car)
  const wingStrutGeo = new THREE.BoxGeometry(0.08, 0.34, 0.24);
  const wingWidth = spec.bodyStyle === 'solar' ? 2.28 : spec.bodyStyle === 'viper' ? 2.16 : 2.02;
  const strutL = new THREE.Mesh(wingStrutGeo, darkCarbonMat);
  strutL.position.set(-0.62, 0.96, 2.02);
  strutL.rotation.x = 0.2;
  const strutR = new THREE.Mesh(wingStrutGeo, darkCarbonMat);
  strutR.position.set(0.62, 0.96, 2.02);
  strutR.rotation.x = 0.2;
  bodyGroup.add(strutL, strutR);

  const wingBlade = new THREE.Mesh(new THREE.BoxGeometry(wingWidth, 0.08, 0.38), trimMat);
  wingBlade.position.set(0, 1.15, 2.1);
  wingBlade.rotation.x = -0.14;
  wingBlade.castShadow = true;
  bodyGroup.add(wingBlade);

  const endPlateGeo = new THREE.BoxGeometry(0.06, 0.26, 0.46);
  const epL = new THREE.Mesh(endPlateGeo, neonAccentMat);
  epL.position.set(-wingWidth / 2, 1.12, 2.1);
  const epR = new THREE.Mesh(endPlateGeo, neonAccentMat);
  epR.position.set(wingWidth / 2, 1.12, 2.1);
  bodyGroup.add(epL, epR);

  // 6. Headlights & Signature Full-Width Taillight Bar
  const headGeo = new THREE.BoxGeometry(0.46, 0.1, 0.12);
  const headL = new THREE.Mesh(headGeo, headlightMat);
  headL.position.set(-0.64, 0.52, -2.23);
  headL.rotation.y = 0.16;
  const headR = new THREE.Mesh(headGeo, headlightMat);
  headR.position.set(0.64, 0.52, -2.23);
  headR.rotation.y = -0.16;
  bodyGroup.add(headL, headR);

  const tailBar = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.11, 0.09), brakeMat);
  tailBar.position.set(0, 0.62, 2.26);
  bodyGroup.add(tailBar);

  const tailFinGeo = new THREE.BoxGeometry(0.1, 0.2, 0.08);
  const tfL = new THREE.Mesh(tailFinGeo, brakeMat);
  tfL.position.set(-0.84, 0.62, 2.26);
  const tfR = new THREE.Mesh(tailFinGeo, brakeMat);
  tfR.position.set(0.84, 0.62, 2.26);
  bodyGroup.add(tfL, tfR);

  // 7. Twin (or Quad for Nova X9) Exhaust Pipes & Nitro Flame Cones
  const exhaustOffsets = spec.bodyStyle === 'solar' ? [-0.62, -0.34, 0.34, 0.62] : [-0.46, 0.46];
  const nitroFlames: THREE.Mesh[] = [];
  const pipeGeo = new THREE.CylinderGeometry(0.085, 0.095, 0.28, 12);
  pipeGeo.rotateX(Math.PI / 2);
  const pipeMat = new THREE.MeshStandardMaterial({ color: 0xb0bed8, metalness: 0.92, roughness: 0.2 });

  const flameGeo = new THREE.ConeGeometry(0.15, 1.45, 12);
  flameGeo.rotateX(Math.PI / 2);
  flameGeo.translate(0, 0, 0.72);
  const flameMat = new THREE.MeshBasicMaterial({
    color: 0x00e5ff,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  exhaustOffsets.forEach((ox) => {
    const pipe = new THREE.Mesh(pipeGeo, pipeMat);
    pipe.position.set(ox, 0.3, 2.34);
    bodyGroup.add(pipe);

    const flame = new THREE.Mesh(flameGeo, flameMat);
    flame.position.set(ox, 0.3, 2.42);
    flame.visible = false;
    bodyGroup.add(flame);
    nitroFlames.push(flame);
  });

  const nitroLight = new THREE.PointLight(0x00e5ff, 0, 12);
  nitroLight.position.set(0, 0.5, 3.1);
  bodyGroup.add(nitroLight);

  // 8. Four Detailed Wheels (front ones inside steer pivots)
  const wheels: THREE.Object3D[] = [];
  const frontWheelPivots: THREE.Object3D[] = [];
  const wheelSpecs: { x: number; z: number; front: boolean }[] = [
    { x: -0.96, z: -1.32, front: true },
    { x: 0.96, z: -1.32, front: true },
    { x: -1.0, z: 1.3, front: false },
    { x: 1.0, z: 1.3, front: false },
  ];

  wheelSpecs.forEach(({ x, z, front }) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, 0.36, z);
    const w = createWheelMesh(spec.rimColor, 0.36, front ? 0.27 : 0.32);
    pivot.add(w);
    root.add(pivot);
    wheels.push(w);
    if (front) frontWheelPivots.push(pivot);
  });

  // 9. Grounded Contact Shadow & Neon Underglow Plane
  const shadowMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(3.2, 5.9),
    new THREE.MeshBasicMaterial({
      map: getShadowTexture(),
      transparent: true,
      depthWrite: false,
      opacity: 0.65,
    }),
  );
  shadowMesh.rotation.x = -Math.PI / 2;
  shadowMesh.position.y = 0.025;
  root.add(shadowMesh);

  const underglowTex = createUnderglowTexture(spec.underglowColor);
  const underglowMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(3.3, 5.6),
    new THREE.MeshBasicMaterial({
      map: underglowTex,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      opacity: 0.72,
    }),
  );
  underglowMesh.rotation.x = -Math.PI / 2;
  underglowMesh.position.y = 0.04;
  root.add(underglowMesh);

  // 10. Brief start-of-race energy shield dome
  const shieldMesh = new THREE.Mesh(
    new THREE.SphereGeometry(2.85, 22, 16),
    new THREE.MeshBasicMaterial({
      color: 0x00e5ff,
      transparent: true,
      opacity: 0.16,
      wireframe: true,
      depthWrite: false,
    }),
  );
  shieldMesh.position.set(0, 0.65, 0);
  shieldMesh.scale.set(0.86, 0.62, 1.05);
  shieldMesh.visible = false;
  root.add(shieldMesh);

  const setColor = (hex: string) => {
    const col = new THREE.Color(hex);
    paintMaterials.forEach((m) => m.color.copy(col));
    neonAccentMat.color.copy(col);
    neonAccentMat.emissive.copy(col);
    const mat = underglowMesh.material as THREE.MeshBasicMaterial;
    if (mat.map) mat.map.dispose();
    mat.map = createUnderglowTexture(hex);
    mat.needsUpdate = true;
  };

  const dispose = () => {
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material.dispose();
        }
      }
    });
  };

  return {
    root,
    bodyGroup,
    wheels,
    frontWheelPivots,
    brakeLights,
    nitroFlames,
    nitroLight,
    paintMaterials,
    underglowMesh,
    shieldMesh,
    setColor,
    dispose,
  };
}

export type TrafficKind = 'sedan' | 'coupe' | 'suv' | 'van';

const TRAFFIC_COLORS = [
  0xff5d73,
  0x4f7cff,
  0xffd166,
  0x2ec4b6,
  0xc77dff,
  0xff9f1c,
  0xf8f9fa,
  0x06d6a0,
];

export function buildTrafficCar(kind: TrafficKind, colorHex?: number): THREE.Group {
  const group = new THREE.Group();
  const color = colorHex ?? TRAFFIC_COLORS[Math.floor(Math.random() * TRAFFIC_COLORS.length)];

  const paintMat = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.28,
    metalness: 0.55,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x0d152a,
    roughness: 0.12,
    metalness: 0.3,
  });
  const darkMat = new THREE.MeshStandardMaterial({
    color: 0x151824,
    roughness: 0.75,
    metalness: 0.2,
  });
  const tailMat = new THREE.MeshStandardMaterial({
    color: 0xff2a6d,
    emissive: 0xff1e56,
    emissiveIntensity: 1.8,
  });
  const headMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xfff3c4,
    emissiveIntensity: 1.6,
  });

  const width = kind === 'van' ? 2.02 : kind === 'suv' ? 1.98 : 1.86;
  const length = kind === 'van' ? 4.8 : kind === 'suv' ? 4.55 : kind === 'coupe' ? 4.2 : 4.35;
  const lowerH = kind === 'van' ? 0.88 : kind === 'suv' ? 0.76 : 0.6;
  const cabinH = kind === 'van' ? 0.78 : kind === 'suv' ? 0.64 : 0.5;
  const cabinLen = kind === 'van' ? 3.55 : kind === 'suv' ? 2.65 : kind === 'coupe' ? 1.75 : 2.15;
  const cabinZ = kind === 'van' ? 0.2 : kind === 'suv' ? 0.25 : 0.15;

  const lower = new THREE.Mesh(new THREE.BoxGeometry(width, lowerH, length), paintMat);
  lower.position.y = 0.28 + lowerH / 2;
  lower.castShadow = true;
  lower.receiveShadow = true;
  group.add(lower);

  const cabin = new THREE.Mesh(new THREE.BoxGeometry(width * 0.86, cabinH, cabinLen), glassMat);
  cabin.position.set(0, 0.28 + lowerH + cabinH / 2 - 0.04, cabinZ);
  group.add(cabin);

  const roof = new THREE.Mesh(new THREE.BoxGeometry(width * 0.84, 0.09, cabinLen * 0.92), paintMat);
  roof.position.set(0, 0.28 + lowerH + cabinH - 0.04, cabinZ);
  group.add(roof);

  // Wheels
  const wheelGeo = new THREE.CylinderGeometry(0.35, 0.35, 0.26, 12);
  wheelGeo.rotateZ(Math.PI / 2);
  const wx = width / 2 - 0.05;
  const wz = length * 0.32;
  [
    [-wx, wz],
    [wx, wz],
    [-wx, -wz],
    [wx, -wz],
  ].forEach(([x, z]) => {
    const w = new THREE.Mesh(wheelGeo, darkMat);
    w.position.set(x, 0.35, z);
    group.add(w);
  });

  // Taillights (facing +Z, toward the player chasing behind)
  const tailGeo = new THREE.BoxGeometry(0.42, 0.14, 0.08);
  const tl = new THREE.Mesh(tailGeo, tailMat);
  tl.position.set(-width * 0.34, 0.62, length / 2 + 0.02);
  const tr = new THREE.Mesh(tailGeo, tailMat);
  tr.position.set(width * 0.34, 0.62, length / 2 + 0.02);
  group.add(tl, tr);

  // Headlights (facing -Z)
  const hl = new THREE.Mesh(tailGeo, headMat);
  hl.position.set(-width * 0.34, 0.62, -length / 2 - 0.02);
  const hr = new THREE.Mesh(tailGeo, headMat);
  hr.position.set(width * 0.34, 0.62, -length / 2 - 0.02);
  group.add(hl, hr);

  // Contact shadow
  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(width + 0.9, length + 0.9),
    new THREE.MeshBasicMaterial({
      map: getShadowTexture(),
      transparent: true,
      depthWrite: false,
      opacity: 0.55,
    }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  group.add(shadow);

  group.userData = { halfWidth: width * 0.46, halfLength: length * 0.47 };
  return group;
}

export function buildCoinMesh(): THREE.Group {
  const g = new THREE.Group();
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xffe44d,
    emissive: 0xffa600,
    emissiveIntensity: 0.85,
    metalness: 0.85,
    roughness: 0.18,
  });
  const innerMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xffe44d,
    emissiveIntensity: 1.2,
    metalness: 0.5,
    roughness: 0.2,
  });

  const rimGeo = new THREE.CylinderGeometry(0.55, 0.55, 0.15, 20);
  rimGeo.rotateX(Math.PI / 2);
  const rim = new THREE.Mesh(rimGeo, goldMat);
  g.add(rim);

  const ringGeo = new THREE.TorusGeometry(0.42, 0.06, 8, 18);
  const ring = new THREE.Mesh(ringGeo, innerMat);
  ring.position.z = 0.08;
  g.add(ring);

  const ring2 = ring.clone();
  ring2.position.z = -0.08;
  g.add(ring2);

  return g;
}
