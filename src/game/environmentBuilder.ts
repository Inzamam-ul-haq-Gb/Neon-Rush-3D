import * as THREE from 'three';
import { ROAD_WIDTH, TrackSpec } from './types';
import {
  createBannerTexture,
  createCityWindowTexture,
  createNeonGridTexture,
  createOceanTexture,
  createRoadTexture,
  createSkyGradientTexture,
} from './textures';

export interface EnvironmentRig {
  group: THREE.Group;
  roadTex: THREE.CanvasTexture;
  groundTex: THREE.CanvasTexture | null;
  oceanTex: THREE.CanvasTexture | null;
  scrollingProps: THREE.Object3D[];
  horizonSun: THREE.Mesh | null;
  update: (delta: number, speed: number, time: number) => void;
  dispose: () => void;
}

const PROP_LOOP_DEPTH = 260;

function buildPalmTree(trunkColor = 0x8b5a2b, leafColor = 0x18c973): THREE.Group {
  const tree = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: trunkColor, roughness: 0.85, metalness: 0.05 });
  const leafMat = new THREE.MeshStandardMaterial({
    color: leafColor,
    roughness: 0.58,
    metalness: 0.05,
    side: THREE.DoubleSide,
  });

  // Curved multi-segment trunk
  const segCount = 5;
  let y = 0;
  let x = 0;
  for (let i = 0; i < segCount; i++) {
    const rBottom = 0.32 - i * 0.04;
    const rTop = 0.27 - i * 0.04;
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBottom, 1.35, 8), trunkMat);
    const tilt = 0.07 * (i + 1);
    seg.position.set(x, y + 0.65, 0);
    seg.rotation.z = -tilt;
    seg.castShadow = true;
    tree.add(seg);
    y += 1.25;
    x += Math.sin(tilt) * 1.1;
  }

  // Radiating fronds at crown
  const crown = new THREE.Group();
  crown.position.set(x, y + 0.15, 0);
  const frondGeo = new THREE.ConeGeometry(0.55, 3.3, 5);
  frondGeo.scale(1, 1, 0.22);
  frondGeo.translate(0, 1.55, 0);

  for (let i = 0; i < 7; i++) {
    const frond = new THREE.Mesh(frondGeo, leafMat);
    const angle = (i / 7) * Math.PI * 2;
    frond.rotation.y = angle;
    frond.rotation.x = 1.05 + (i % 2) * 0.16;
    crown.add(frond);
  }
  tree.add(crown);
  return tree;
}

function buildLightGantry(colorA: string, colorB: string, label?: string): THREE.Group {
  const g = new THREE.Group();
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x1e2547, metalness: 0.72, roughness: 0.35 });
  const glowA = new THREE.MeshStandardMaterial({
    color: new THREE.Color(colorA),
    emissive: new THREE.Color(colorA),
    emissiveIntensity: 1.9,
  });
  const glowB = new THREE.MeshStandardMaterial({
    color: new THREE.Color(colorB),
    emissive: new THREE.Color(colorB),
    emissiveIntensity: 1.9,
  });

  const halfW = ROAD_WIDTH / 2 + 1.3;
  const height = 7.4;

  const pillarL = new THREE.Mesh(new THREE.BoxGeometry(0.65, height, 0.65), frameMat);
  pillarL.position.set(-halfW, height / 2, 0);
  const pillarR = new THREE.Mesh(new THREE.BoxGeometry(0.65, height, 0.65), frameMat);
  pillarR.position.set(halfW, height / 2, 0);
  g.add(pillarL, pillarR);

  // Glowing side accent strips
  const stripL = new THREE.Mesh(new THREE.BoxGeometry(0.18, height - 0.8, 0.18), glowA);
  stripL.position.set(-halfW + 0.36, height / 2, 0.25);
  const stripR = new THREE.Mesh(new THREE.BoxGeometry(0.18, height - 0.8, 0.18), glowB);
  stripR.position.set(halfW - 0.36, height / 2, 0.25);
  g.add(stripL, stripR);

  // Overhead crossbeam
  const beam = new THREE.Mesh(new THREE.BoxGeometry(halfW * 2 + 1.2, 0.55, 0.75), frameMat);
  beam.position.set(0, height + 0.1, 0);
  g.add(beam);

  const neonBar = new THREE.Mesh(new THREE.BoxGeometry(halfW * 2, 0.18, 0.24), glowA);
  neonBar.position.set(0, height - 0.2, 0.35);
  g.add(neonBar);

  if (label) {
    const bannerTex = createBannerTexture(label, colorA, colorB);
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(8.6, 2.0),
      new THREE.MeshBasicMaterial({ map: bannerTex, side: THREE.DoubleSide }),
    );
    sign.position.set(0, height + 1.35, 0.38);
    g.add(sign);
  }

  return g;
}

function buildStreetLamp(glowColor: string, side: -1 | 1): THREE.Group {
  const g = new THREE.Group();
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x242c52, metalness: 0.7, roughness: 0.38 });
  const lampMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(glowColor),
    emissive: new THREE.Color(glowColor),
    emissiveIntensity: 2.2,
  });

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 5.8, 8), poleMat);
  pole.position.y = 2.9;
  g.add(pole);

  const arm = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.12, 0.12), poleMat);
  arm.position.set(-side * 0.85, 5.75, 0);
  g.add(arm);

  const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.12, 0.24), lampMat);
  bulb.position.set(-side * 1.45, 5.66, 0);
  g.add(bulb);

  return g;
}

export function buildTrackEnvironment(
  track: TrackSpec,
  scene: THREE.Scene,
  maxAnisotropy: number,
  reducedDetail = false,
): EnvironmentRig {
  const group = new THREE.Group();
  const scrollingProps: THREE.Object3D[] = [];
  let groundTex: THREE.CanvasTexture | null = null;
  let oceanTex: THREE.CanvasTexture | null = null;
  let horizonSun: THREE.Mesh | null = null;

  // Sky Dome
  const skyTex = createSkyGradientTexture(
    track.skyTop,
    track.skyHorizon,
    track.id === 'sunset-highway' ? '#FFE066' : track.id === 'neon-city' ? '#FF3D9A' : '#B8F6FF',
  );
  scene.background = new THREE.Color(track.fogColor);
  scene.fog = new THREE.Fog(track.fogColor, track.fogNear, track.fogFar);

  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(340, 28, 18),
    new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false }),
  );
  group.add(skyDome);

  // Endless Road Surface
  const roadTex = createRoadTexture(track, maxAnisotropy);
  const roadGeo = new THREE.PlaneGeometry(ROAD_WIDTH, 320);
  const roadMat = new THREE.MeshStandardMaterial({
    map: roadTex,
    roughness: track.id === 'neon-city' ? 0.34 : 0.68,
    metalness: track.id === 'neon-city' ? 0.28 : 0.08,
  });
  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.rotation.x = -Math.PI / 2;
  roadMesh.position.set(0, 0, -110);
  roadMesh.receiveShadow = true;
  group.add(roadMesh);

  // Raised side curbs / guardrails extending along highway
  const railHeight = 0.55;
  const railMatA = new THREE.MeshStandardMaterial({
    color: new THREE.Color(track.curbA),
    roughness: 0.35,
    metalness: 0.4,
    emissive: track.id === 'neon-city' ? new THREE.Color(track.curbA) : new THREE.Color(0x000000),
    emissiveIntensity: track.id === 'neon-city' ? 0.85 : 0,
  });
  const railMatB = new THREE.MeshStandardMaterial({
    color: new THREE.Color(track.curbB),
    roughness: 0.35,
    metalness: 0.4,
    emissive: track.id === 'neon-city' ? new THREE.Color(track.curbB) : new THREE.Color(0x000000),
    emissiveIntensity: track.id === 'neon-city' ? 0.85 : 0,
  });

  const leftRail = new THREE.Mesh(new THREE.BoxGeometry(0.45, railHeight, 320), railMatA);
  leftRail.position.set(-ROAD_WIDTH / 2 - 0.3, railHeight / 2, -110);
  const rightRail = new THREE.Mesh(new THREE.BoxGeometry(0.45, railHeight, 320), railMatB);
  rightRail.position.set(ROAD_WIDTH / 2 + 0.3, railHeight / 2, -110);
  group.add(leftRail, rightRail);

  // Track-specific ground planes, distant scenery & repeating roadside props
  if (track.id === 'neon-city') {
    groundTex = createNeonGridTexture('#00E5FF', '#8B5CF6', maxAnisotropy);
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(360, 360),
      new THREE.MeshStandardMaterial({ map: groundTex, roughness: 0.5, metalness: 0.45 }),
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, -0.06, -120);
    group.add(ground);

    // Horizon neon synth-moon / sun disc
    horizonSun = new THREE.Mesh(
      new THREE.CircleGeometry(36, 40),
      new THREE.MeshBasicMaterial({ color: 0xff3d9a, fog: false }),
    );
    horizonSun.position.set(0, 36, -245);
    group.add(horizonSun);

    const sunHalo = new THREE.Mesh(
      new THREE.RingGeometry(36, 43, 40),
      new THREE.MeshBasicMaterial({ color: 0x00e5ff, fog: false, side: THREE.DoubleSide }),
    );
    sunHalo.position.set(0, 36, -246);
    group.add(sunHalo);

    // Procedural skyscrapers on both sides
    const winTexA = createCityWindowTexture(['#00E5FF', '#8B5CF6', '#FFFFFF'], maxAnisotropy);
    const winTexB = createCityWindowTexture(['#FF3D9A', '#FFE44D', '#00E5FF'], maxAnisotropy);
    const bMatA = new THREE.MeshStandardMaterial({
      map: winTexA,
      emissiveMap: winTexA,
      emissive: 0xffffff,
      emissiveIntensity: 0.65,
      roughness: 0.3,
      metalness: 0.6,
    });
    const bMatB = new THREE.MeshStandardMaterial({
      map: winTexB,
      emissiveMap: winTexB,
      emissive: 0xffffff,
      emissiveIntensity: 0.65,
      roughness: 0.3,
      metalness: 0.6,
    });

    const accentPalette = [0x00e5ff, 0xff3d9a, 0x8b5cf6, 0xffe44d];
    const towerRows = reducedDetail ? 10 : 20;
    for (let i = 0; i < towerRows; i++) {
      const z = -PROP_LOOP_DEPTH + i * (PROP_LOOP_DEPTH / (towerRows / 2));
      [-1, 1].forEach((side) => {
        const w = 7 + Math.random() * 8;
        const d = 7 + Math.random() * 7;
        const h = 16 + Math.random() * 38;
        const tower = new THREE.Group();
        const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), (i + (side > 0 ? 1 : 0)) % 2 === 0 ? bMatA : bMatB);
        mesh.position.y = h / 2;
        tower.add(mesh);

        // Glowing rooftop crown trim
        const trimCol = accentPalette[(i + (side > 0 ? 2 : 0)) % accentPalette.length];
        const crown = new THREE.Mesh(
          new THREE.BoxGeometry(w + 0.3, 0.55, d + 0.3),
          new THREE.MeshBasicMaterial({ color: trimCol }),
        );
        crown.position.y = h + 0.28;
        tower.add(crown);

        // Antenna spire on taller towers
        if (h > 30) {
          const spire = new THREE.Mesh(
            new THREE.CylinderGeometry(0.12, 0.24, 7, 6),
            new THREE.MeshStandardMaterial({ color: trimCol, emissive: trimCol, emissiveIntensity: 1.4 }),
          );
          spire.position.y = h + 3.8;
          tower.add(spire);
        }

        tower.position.set(side * (ROAD_WIDTH / 2 + 8 + Math.random() * 9), 0, z);
        group.add(tower);
        scrollingProps.push(tower);
      });
    }

    // Light gantries & streetlamps
    for (let i = 0; i < 4; i++) {
      const gantry = buildLightGantry(
        i % 2 === 0 ? '#00E5FF' : '#FF3D9A',
        i % 2 === 0 ? '#8B5CF6' : '#FFE44D',
        i === 0 ? 'NEON RUSH 3D' : i === 2 ? 'TURBO ZONE' : undefined,
      );
      gantry.position.z = -i * 65;
      group.add(gantry);
      scrollingProps.push(gantry);
    }

    const lampRows = reducedDetail ? 5 : 10;
    for (let i = 0; i < lampRows; i++) {
      const z = -PROP_LOOP_DEPTH + i * (PROP_LOOP_DEPTH / lampRows);
      const lampL = buildStreetLamp('#00E5FF', -1);
      lampL.position.set(-ROAD_WIDTH / 2 - 1.15, 0, z);
      const lampR = buildStreetLamp('#FF3D9A', 1);
      lampR.position.set(ROAD_WIDTH / 2 + 1.15, 0, z);
      group.add(lampL, lampR);
      scrollingProps.push(lampL, lampR);
    }
  } else if (track.id === 'sunset-highway') {
    const sand = new THREE.Mesh(
      new THREE.PlaneGeometry(380, 380),
      new THREE.MeshStandardMaterial({ color: 0xc9653b, roughness: 0.92, metalness: 0.04 }),
    );
    sand.rotation.x = -Math.PI / 2;
    sand.position.set(0, -0.06, -120);
    sand.receiveShadow = true;
    group.add(sand);

    // Giant blazing sunset sun
    horizonSun = new THREE.Mesh(
      new THREE.CircleGeometry(46, 48),
      new THREE.MeshBasicMaterial({ color: 0xffe44d, fog: false }),
    );
    horizonSun.position.set(0, 34, -260);
    group.add(horizonSun);

    // Retro horizontal sunset bands
    for (let b = 0; b < 4; b++) {
      const band = new THREE.Mesh(
        new THREE.PlaneGeometry(96, 2.2 + b * 0.9),
        new THREE.MeshBasicMaterial({ color: 0xff6b35, fog: false }),
      );
      band.position.set(0, 12 + b * 8.2, -258);
      group.add(band);
    }

    // Layered canyon mountains along horizon sides
    const mesaMat1 = new THREE.MeshStandardMaterial({ color: 0x8f3353, roughness: 0.88, flatShading: true });
    const mesaMat2 = new THREE.MeshStandardMaterial({ color: 0xb84a39, roughness: 0.9, flatShading: true });

    const mesaCount = reducedDetail ? 9 : 18;
    for (let i = 0; i < mesaCount; i++) {
      const z = -PROP_LOOP_DEPTH + i * (PROP_LOOP_DEPTH / mesaCount);
      [-1, 1].forEach((side) => {
        const radius = 10 + Math.random() * 14;
        const height = 12 + Math.random() * 24;
        const rock = new THREE.Mesh(
          new THREE.ConeGeometry(radius, height, 6),
          i % 2 === 0 ? mesaMat1 : mesaMat2,
        );
        rock.position.set(side * (ROAD_WIDTH / 2 + 24 + Math.random() * 34), height / 2 - 1, z);
        rock.rotation.y = Math.random() * Math.PI;
        group.add(rock);
        scrollingProps.push(rock);
      });
    }

    // Palm trees lining the highway
    const sunsetPalmCount = reducedDetail ? 7 : 14;
    for (let i = 0; i < sunsetPalmCount; i++) {
      const z = -PROP_LOOP_DEPTH + i * (PROP_LOOP_DEPTH / sunsetPalmCount);
      const pL = buildPalmTree(0x5c3621, 0x264b3b);
      pL.position.set(-ROAD_WIDTH / 2 - 4.5 - Math.random() * 3, 0, z);
      pL.scale.setScalar(0.95 + Math.random() * 0.45);
      pL.rotation.y = Math.random() * Math.PI * 2;
      const pR = buildPalmTree(0x5c3621, 0x355c32);
      pR.position.set(ROAD_WIDTH / 2 + 4.5 + Math.random() * 3, 0, z + 6);
      pR.scale.setScalar(0.95 + Math.random() * 0.45);
      pR.rotation.y = Math.random() * Math.PI * 2;
      group.add(pL, pR);
      scrollingProps.push(pL, pR);
    }

    for (let i = 0; i < 3; i++) {
      const gantry = buildLightGantry('#FFE44D', '#FF8A00', i === 0 ? 'SUNSET RUN' : undefined);
      gantry.position.z = -i * 86;
      group.add(gantry);
      scrollingProps.push(gantry);
    }
  } else {
    // Tropical Coast: bright ocean on the left, golden beach, lush green hills on the right
    oceanTex = createOceanTexture(maxAnisotropy);
    const ocean = new THREE.Mesh(
      new THREE.PlaneGeometry(180, 380),
      new THREE.MeshStandardMaterial({
        map: oceanTex,
        roughness: 0.22,
        metalness: 0.35,
      }),
    );
    ocean.rotation.x = -Math.PI / 2;
    ocean.position.set(-100, -0.35, -120);
    group.add(ocean);

    // Golden sandy shoreline strip next to left side of highway
    const beach = new THREE.Mesh(
      new THREE.PlaneGeometry(16, 380),
      new THREE.MeshStandardMaterial({ color: 0xf7dca2, roughness: 0.92, metalness: 0.02 }),
    );
    beach.rotation.x = -Math.PI / 2;
    beach.position.set(-ROAD_WIDTH / 2 - 7, -0.1, -120);
    beach.receiveShadow = true;
    group.add(beach);

    // Lush green coastal meadow on the right
    const grass = new THREE.Mesh(
      new THREE.PlaneGeometry(180, 380),
      new THREE.MeshStandardMaterial({ color: 0x38b86d, roughness: 0.88, metalness: 0.04 }),
    );
    grass.rotation.x = -Math.PI / 2;
    grass.position.set(ROAD_WIDTH / 2 + 89, -0.06, -120);
    grass.receiveShadow = true;
    group.add(grass);

    // Bright tropical sun
    horizonSun = new THREE.Mesh(
      new THREE.CircleGeometry(28, 36),
      new THREE.MeshBasicMaterial({ color: 0xfff5b8, fog: false }),
    );
    horizonSun.position.set(-55, 62, -255);
    group.add(horizonSun);

    // Stylized emerald hills on the right
    const hillMat = new THREE.MeshStandardMaterial({ color: 0x269959, roughness: 0.82, flatShading: true });
    const hillCount = reducedDetail ? 6 : 12;
    for (let i = 0; i < hillCount; i++) {
      const hill = new THREE.Mesh(new THREE.SphereGeometry(14 + Math.random() * 12, 10, 8), hillMat);
      hill.scale.set(1.2, 0.55 + Math.random() * 0.35, 1.3);
      hill.position.set(
        ROAD_WIDTH / 2 + 24 + Math.random() * 26,
        -1.5,
        -PROP_LOOP_DEPTH + i * (PROP_LOOP_DEPTH / hillCount),
      );
      group.add(hill);
      scrollingProps.push(hill);
    }

    // Vibrant green palm trees on both sides
    const coastPalmCount = reducedDetail ? 8 : 16;
    for (let i = 0; i < coastPalmCount; i++) {
      const z = -PROP_LOOP_DEPTH + i * (PROP_LOOP_DEPTH / coastPalmCount);
      const pL = buildPalmTree(0x8e6238, 0x16c968);
      pL.position.set(-ROAD_WIDTH / 2 - 3.6 - Math.random() * 2.5, 0, z);
      pL.scale.setScalar(0.9 + Math.random() * 0.45);
      pL.rotation.y = Math.random() * Math.PI * 2;

      const pR = buildPalmTree(0x8e6238, 0x21de72);
      pR.position.set(ROAD_WIDTH / 2 + 3.8 + Math.random() * 4, 0, z + 5);
      pR.scale.setScalar(0.9 + Math.random() * 0.5);
      pR.rotation.y = Math.random() * Math.PI * 2;
      group.add(pL, pR);
      scrollingProps.push(pL, pR);
    }

    // Coastal resort umbrellas along beach
    const umbColors = [0xff3d9a, 0xffe44d, 0x00e5ff, 0xff8a00];
    const umbrellaCount = reducedDetail ? 4 : 8;
    for (let i = 0; i < umbrellaCount; i++) {
      const umb = new THREE.Group();
      const stick = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.06, 2.2, 6),
        new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 }),
      );
      stick.position.y = 1.1;
      const top = new THREE.Mesh(
        new THREE.ConeGeometry(1.5, 0.65, 8),
        new THREE.MeshStandardMaterial({ color: umbColors[i % umbColors.length], roughness: 0.55 }),
      );
      top.position.y = 2.2;
      umb.add(stick, top);
      umb.position.set(
        -ROAD_WIDTH / 2 - 7.5 - (i % 2) * 2.5,
        -0.05,
        -PROP_LOOP_DEPTH + i * (PROP_LOOP_DEPTH / umbrellaCount),
      );
      group.add(umb);
      scrollingProps.push(umb);
    }

    // Fluffy stylized clouds overhead
    const cloudMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.88, fog: false });
    const cloudCount = reducedDetail ? 4 : 8;
    for (let i = 0; i < cloudCount; i++) {
      const cloud = new THREE.Group();
      for (let c = 0; c < 3; c++) {
        const puff = new THREE.Mesh(new THREE.SphereGeometry(5 + c * 1.4, 10, 8), cloudMat);
        puff.position.set((c - 1) * 5.2, c === 1 ? 1.5 : 0, 0);
        puff.scale.set(1.2, 0.65, 0.9);
        cloud.add(puff);
      }
      cloud.position.set((Math.random() - 0.5) * 180, 48 + Math.random() * 24, -120 - Math.random() * 140);
      group.add(cloud);
    }

    for (let i = 0; i < 3; i++) {
      const gantry = buildLightGantry('#00E5FF', '#FFE44D', i === 0 ? 'COASTAL GP' : undefined);
      gantry.position.z = -i * 86;
      group.add(gantry);
      scrollingProps.push(gantry);
    }
  }

  scene.add(group);

  const update = (delta: number, speed: number, time: number) => {
    const moveZ = speed * delta;
    // Scroll road texture matching world units
    roadTex.offset.y += moveZ * 0.0218;
    if (groundTex) {
      groundTex.offset.y += moveZ * 0.05;
    }
    if (oceanTex) {
      oceanTex.offset.y += moveZ * 0.032;
      oceanTex.offset.x = Math.sin(time * 0.6) * 0.08;
    }
    for (let i = 0; i < scrollingProps.length; i++) {
      const prop = scrollingProps[i];
      prop.position.z += moveZ;
      if (prop.position.z > 42) {
        prop.position.z -= PROP_LOOP_DEPTH;
      }
    }
  };

  const dispose = () => {
    scene.remove(group);
    group.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material.dispose();
        }
      }
    });
    roadTex.dispose();
    skyTex.dispose();
    if (groundTex) groundTex.dispose();
    if (oceanTex) oceanTex.dispose();
  };

  return {
    group,
    roadTex,
    groundTex,
    oceanTex,
    scrollingProps,
    horizonSun,
    update,
    dispose,
  };
}
