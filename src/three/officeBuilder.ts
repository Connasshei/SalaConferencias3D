import * as THREE from 'three';
import type { RoomId } from '../shared/types';
import {
  createArenaTexture,
  createCrisisFloorTexture,
  createFloorTileTexture,
  createMeetingFloorTexture,
  createRoomSignTexture,
  createWoodFloorTexture,
} from './textures';

export interface OfficeWorld {
  root: THREE.Group;
  clickables: THREE.Object3D[];
  beaconMesh: THREE.Mesh;
  celebrationParticles: {
    mesh: THREE.InstancedMesh;
    trigger: (x: number, z: number) => void;
    update: (dt: number) => void;
  };
}

function makeTableGroup(
  width: number,
  depth: number,
  topColor: number,
  legColor: number
): THREE.Group {
  const g = new THREE.Group();
  const topMat = new THREE.MeshStandardMaterial({
    color: topColor,
    roughness: 0.4,
    metalness: 0.08,
  });
  const legMat = new THREE.MeshStandardMaterial({
    color: legColor,
    roughness: 0.25,
    metalness: 0.78,
  });

  const top = new THREE.Mesh(new THREE.BoxGeometry(width, 0.1, depth), topMat);
  top.position.y = 0.78;
  top.castShadow = true;
  top.receiveShadow = true;
  g.add(top);

  const legGeo = new THREE.CylinderGeometry(0.05, 0.05, 0.74, 10);
  const ox = width / 2 - 0.18;
  const oz = depth / 2 - 0.18;
  for (const [lx, lz] of [
    [-ox, -oz],
    [ox, -oz],
    [-ox, oz],
    [ox, oz],
  ]) {
    const leg = new THREE.Mesh(legGeo, legMat);
    leg.position.set(lx, 0.37, lz);
    leg.castShadow = true;
    g.add(leg);
  }
  return g;
}

function makeChairGroup(seatColor: number): THREE.Group {
  const g = new THREE.Group();
  const seatMat = new THREE.MeshStandardMaterial({ color: seatColor, roughness: 0.7, metalness: 0.05 });
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.25, metalness: 0.8 });

  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.08, 0.52), seatMat);
  seat.position.y = 0.46;
  seat.castShadow = true;
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.52, 0.08), seatMat);
  back.position.set(0, 0.74, -0.22);
  back.castShadow = true;
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.42, 10), frameMat);
  stem.position.y = 0.23;
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.04, 14), frameMat);
  base.position.y = 0.02;

  g.add(seat, back, stem, base);
  return g;
}

function makePlantGroup(): THREE.Group {
  const g = new THREE.Group();
  const potMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35, metalness: 0.1 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.75, metalness: 0.02 });
  const stemMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.9, metalness: 0 });

  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.28, 0.55, 14), potMat);
  pot.position.y = 0.275;
  pot.castShadow = true;
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 0.7, 8), stemMat);
  trunk.position.y = 0.75;
  const canopy1 = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.55, 0.7), leafMat);
  canopy1.position.y = 1.15;
  canopy1.castShadow = true;
  const canopy2 = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.42, 0.48), leafMat);
  canopy2.position.set(0.12, 1.48, -0.06);
  canopy2.castShadow = true;

  g.add(pot, trunk, canopy1, canopy2);
  return g;
}

function makeSignboard(
  title: string,
  subtitle: string,
  accentHex: string,
  maxAnisotropy: number
): THREE.Group {
  const g = new THREE.Group();
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.3, metalness: 0.7 });
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.5, 10), frameMat);
  post.position.y = 1.25;

  const board = new THREE.Mesh(new THREE.BoxGeometry(3.6, 1.15, 0.12), frameMat);
  board.position.y = 2.65;
  board.castShadow = true;

  const tex = createRoomSignTexture(title, subtitle, accentHex, maxAnisotropy);
  const face = new THREE.Mesh(
    new THREE.PlaneGeometry(3.46, 1.04),
    new THREE.MeshBasicMaterial({ map: tex })
  );
  face.position.set(0, 2.65, 0.065);

  const backFace = face.clone();
  backFace.rotation.y = Math.PI;
  backFace.position.z = -0.065;

  g.add(post, board, face, backFace);
  return g;
}

export function buildOfficeWorld(maxAnisotropy: number, isSoftwareGl: boolean): OfficeWorld {
  const root = new THREE.Group();
  const clickables: THREE.Object3D[] = [];

  // 1. Main Studio Floor (44 x 38)
  const floorTex = createFloorTileTexture(maxAnisotropy);
  const floorMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: floorTex,
    roughness: 0.75,
    metalness: 0.05,
  });
  const mainFloor = new THREE.Mesh(new THREE.PlaneGeometry(44, 38), floorMat);
  mainFloor.rotation.x = -Math.PI / 2;
  mainFloor.receiveShadow = true;
  mainFloor.userData.walkFloor = true;
  root.add(mainFloor);
  clickables.push(mainFloor);

  // Exterior terrace skirt so floor never looks like a floating thin paper
  const slab = new THREE.Mesh(
    new THREE.BoxGeometry(44.6, 0.6, 38.6),
    new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.85, metalness: 0.1 })
  );
  slab.position.y = -0.32;
  root.add(slab);

  // Perimeter low architectural glass & timber walls (open studio sightlines)
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.7, metalness: 0.05 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.35, metalness: 0.7 });
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0xbfdbfe,
    roughness: 0.08,
    metalness: 0.05,
    transparent: true,
    opacity: isSoftwareGl ? 0.32 : 0.45,
    depthWrite: false,
  });

  const addDivider = (x: number, z: number, w: number, d: number, isGlass = true) => {
    const base = new THREE.Mesh(new THREE.BoxGeometry(w, 0.55, d), wallMat);
    base.position.set(x, 0.275, z);
    base.castShadow = true;
    base.receiveShadow = true;
    root.add(base);

    if (isGlass) {
      const glass = new THREE.Mesh(new THREE.BoxGeometry(w, 1.5, d * 0.4), glassMat);
      glass.position.set(x, 1.3, z);
      const topRail = new THREE.Mesh(new THREE.BoxGeometry(w, 0.08, d * 0.7), trimMat);
      topRail.position.set(x, 2.08, z);
      root.add(glass, topRail);
    }
  };

  // Perimeter borders
  addDivider(0, -19, 44, 0.4, false);
  addDivider(0, 19, 44, 0.4, false);
  addDivider(-22, 0, 0.4, 38, false);
  addDivider(22, 0, 0.4, 38, false);

  // Interior glass partitions with wide open walkways (4m+ openings)
  addDivider(-12, -2.5, 11, 0.24, true); // South edge of Meeting Room
  addDivider(12, -2.5, 11, 0.24, true);  // South edge of Crisis Room
  addDivider(-12, 2.5, 11, 0.24, true);  // North edge of Lounge
  addDivider(12, 2.5, 11, 0.24, true);   // North edge of Arena

  // 2. ZONE A: Recepción Central (0, 0) - Sky Blue welcoming rug & trim ring
  const lobbyTrim = new THREE.Mesh(
    new THREE.RingGeometry(4.55, 4.85, 36),
    new THREE.MeshStandardMaterial({ color: 0x60a5fa, roughness: 0.7, metalness: 0 })
  );
  lobbyTrim.rotation.x = -Math.PI / 2;
  lobbyTrim.position.set(0, 0.025, 0);
  root.add(lobbyTrim);

  const lobbyRug = new THREE.Mesh(
    new THREE.CircleGeometry(4.6, 36),
    new THREE.MeshStandardMaterial({ color: 0xdbeafe, roughness: 0.88, metalness: 0 })
  );
  lobbyRug.rotation.x = -Math.PI / 2;
  lobbyRug.position.set(0, 0.02, 0);
  lobbyRug.userData.roomId = 'lobby' as RoomId;
  root.add(lobbyRug);
  clickables.push(lobbyRug);

  // Friendly warm walkway runner strips connecting reception to rooms
  const runnerMat = new THREE.MeshStandardMaterial({ color: 0xe7dfd1, roughness: 0.85, metalness: 0 });
  const runnerNorthSouth = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.015, 22), runnerMat);
  runnerNorthSouth.position.set(0, 0.008, 0);
  const runnerEastWest = new THREE.Mesh(new THREE.BoxGeometry(24, 0.015, 3.2), runnerMat);
  runnerEastWest.position.set(0, 0.008, 0);
  root.add(runnerNorthSouth, runnerEastWest);
  clickables.push(runnerNorthSouth, runnerEastWest);

  const receptionDesk = makeTableGroup(3.6, 1.2, 0xf8fafc, 0x2563eb);
  receptionDesk.position.set(0, 0, -2.2);
  root.add(receptionDesk);

  const monitor = new THREE.Mesh(
    new THREE.BoxGeometry(1.1, 0.65, 0.08),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.2, metalness: 0.6 })
  );
  monitor.position.set(0, 1.18, -2.2);
  root.add(monitor);

  const lobbySign = makeSignboard('RECEPCIÓN CENTRAL', 'Roles y Bienvenida', '#2563eb', maxAnisotropy);
  lobbySign.position.set(0, 0, -4.4);
  root.add(lobbySign);

  const plant1 = makePlantGroup();
  plant1.position.set(-4.2, 0, -3.5);
  const plant2 = makePlantGroup();
  plant2.position.set(4.2, 0, -3.5);
  root.add(plant1, plant2);

  // 3. ZONE B: Sala de Reuniones Norte (-12, -10) - Fresh Mint/Sage floor
  const meetingTex = createMeetingFloorTexture(maxAnisotropy);
  const meetingPad = new THREE.Mesh(
    new THREE.BoxGeometry(12, 0.04, 10),
    new THREE.MeshStandardMaterial({ color: 0xffffff, map: meetingTex, roughness: 0.8, metalness: 0 })
  );
  meetingPad.position.set(-12, 0.02, -10);
  meetingPad.userData.roomId = 'meeting' as RoomId;
  root.add(meetingPad);
  clickables.push(meetingPad);

  const confTable = makeTableGroup(5.6, 2.4, 0xf1f5f9, 0x15803d);
  confTable.position.set(-12, 0, -10);
  root.add(confTable);

  for (const cx of [-13.8, -12, -10.2]) {
    const c1 = makeChairGroup(0x16a34a);
    c1.position.set(cx, 0, -11.7);
    const c2 = makeChairGroup(0x16a34a);
    c2.position.set(cx, 0, -8.3);
    c2.rotation.y = Math.PI;
    root.add(c1, c2);
  }

  const meetingSign = makeSignboard('SALA DE REUNIONES', 'Chat, Voz y Acuerdos', '#16a34a', maxAnisotropy);
  meetingSign.position.set(-12, 0, -15.5);
  root.add(meetingSign);

  // 4. ZONE C: Sala de Crisis y Proyectos (12, -10) - Warm Apricot/Amber tactical floor
  const crisisTex = createCrisisFloorTexture(maxAnisotropy);
  const crisisPad = new THREE.Mesh(
    new THREE.BoxGeometry(12, 0.04, 10),
    new THREE.MeshStandardMaterial({ color: 0xffffff, map: crisisTex, roughness: 0.8, metalness: 0 })
  );
  crisisPad.position.set(12, 0.02, -10);
  crisisPad.userData.roomId = 'crisis' as RoomId;
  root.add(crisisPad);
  clickables.push(crisisPad);

  const crisisTable = makeTableGroup(4.8, 2.2, 0x1e293b, 0xd97706);
  crisisTable.position.set(12, 0, -10);
  root.add(crisisTable);

  const alertConsole = new THREE.Mesh(
    new THREE.BoxGeometry(1.4, 0.5, 0.9),
    new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xd97706,
      emissiveIntensity: 0.35,
      roughness: 0.3,
    })
  );
  alertConsole.position.set(12, 1.05, -10);
  root.add(alertConsole);

  const crisisSign = makeSignboard('SALA DE CRISIS', 'Conflictos y Bloqueos', '#d97706', maxAnisotropy);
  crisisSign.position.set(12, 0, -15.5);
  root.add(crisisSign);

  // 5. ZONE D: Café y Convivencia (-12, 10)
  const woodTex = createWoodFloorTexture(maxAnisotropy);
  const loungePad = new THREE.Mesh(
    new THREE.BoxGeometry(12, 0.04, 10),
    new THREE.MeshStandardMaterial({ color: 0xffffff, map: woodTex, roughness: 0.65, metalness: 0.05 })
  );
  loungePad.position.set(-12, 0.02, 10);
  loungePad.userData.roomId = 'lounge' as RoomId;
  root.add(loungePad);
  clickables.push(loungePad);

  const cafeCounter = makeTableGroup(4.2, 1.1, 0xfef3c7, 0x78350f);
  cafeCounter.position.set(-12, 0, 13.5);
  root.add(cafeCounter);

  const espressoMachine = new THREE.Mesh(
    new THREE.BoxGeometry(0.9, 0.65, 0.6),
    new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.2, metalness: 0.85 })
  );
  espressoMachine.position.set(-12, 1.15, 13.5);
  root.add(espressoMachine);

  const cafeTable = makeTableGroup(2.0, 2.0, 0xf8fafc, 0x0f766e);
  cafeTable.position.set(-12, 0, 9.2);
  root.add(cafeTable);

  const loungeSign = makeSignboard('CAFÉ Y CONVIVENCIA', 'Pausas y Celebraciones', '#059669', maxAnisotropy);
  loungeSign.position.set(-12, 0, 15.8);
  loungeSign.rotation.y = Math.PI;
  root.add(loungeSign);

  // 6. ZONE E: Arena Cooperativa (12, 10)
  const arenaTex = createArenaTexture(maxAnisotropy);
  const arenaPad = new THREE.Mesh(
    new THREE.BoxGeometry(12, 0.04, 10),
    new THREE.MeshStandardMaterial({ color: 0xffffff, map: arenaTex, roughness: 0.6, metalness: 0.1 })
  );
  arenaPad.position.set(12, 0.02, 10);
  arenaPad.userData.roomId = 'arena' as RoomId;
  root.add(arenaPad);
  clickables.push(arenaPad);

  const beaconPedestal = new THREE.Mesh(
    new THREE.CylinderGeometry(0.9, 1.1, 0.45, 16),
    new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.3, metalness: 0.7 })
  );
  beaconPedestal.position.set(12, 0.225, 10);
  root.add(beaconPedestal);

  const beaconMesh = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.55, 0),
    new THREE.MeshStandardMaterial({
      color: 0x3b82f6,
      emissive: 0x1d4ed8,
      emissiveIntensity: 0.45,
      roughness: 0.18,
      metalness: 0.6,
    })
  );
  beaconMesh.position.set(12, 1.25, 10);
  root.add(beaconMesh);

  // 4 Cooperative Node Pillars around beacon
  const nodeOffsets = [
    [-2.8, -2.2],
    [2.8, -2.2],
    [-2.8, 2.2],
    [2.8, 2.2],
  ];
  for (const [ox, oz] of nodeOffsets) {
    const pillar = new THREE.Mesh(
      new THREE.BoxGeometry(0.85, 0.9, 0.85),
      new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.35, metalness: 0.25 })
    );
    pillar.position.set(12 + ox, 0.45, 10 + oz);
    pillar.castShadow = true;
    root.add(pillar);
  }

  const arenaSign = makeSignboard('ARENA COOPERATIVA', 'Minijuegos de Equipo', '#4f46e5', maxAnisotropy);
  arenaSign.position.set(12, 0, 15.8);
  arenaSign.rotation.y = Math.PI;
  root.add(arenaSign);

  // 7. Pooled Confetti / Celebration Particles (Zero-GC InstancedMesh)
  const MAX_PARTICLES = 60;
  const partGeo = new THREE.BoxGeometry(0.14, 0.14, 0.04);
  const partMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4, metalness: 0.1 });
  const partInst = new THREE.InstancedMesh(partGeo, partMat, MAX_PARTICLES);
  partInst.frustumCulled = false;

  const pState = Array.from({ length: MAX_PARTICLES }, () => ({
    active: false,
    x: 0,
    y: -10,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    life: 0,
  }));
  const dummy = new THREE.Object3D();
  const palette = [0x2563eb, 0x16a34a, 0xf59e0b, 0x0ea5e9, 0xec4899];
  for (let i = 0; i < MAX_PARTICLES; i++) {
    partInst.setColorAt(i, new THREE.Color(palette[i % palette.length]));
    dummy.position.set(0, -10, 0);
    dummy.scale.setScalar(0);
    dummy.updateMatrix();
    partInst.setMatrixAt(i, dummy.matrix);
  }
  partInst.instanceMatrix.needsUpdate = true;
  if (partInst.instanceColor) partInst.instanceColor.needsUpdate = true;
  root.add(partInst);

  const celebrationParticles = {
    mesh: partInst,
    trigger(cx: number, cz: number) {
      for (let i = 0; i < MAX_PARTICLES; i++) {
        const p = pState[i];
        p.active = true;
        p.x = cx + (Math.random() - 0.5) * 2.4;
        p.y = 1.4 + Math.random() * 1.2;
        p.z = cz + (Math.random() - 0.5) * 2.4;
        p.vx = (Math.random() - 0.5) * 4.5;
        p.vy = 3.5 + Math.random() * 3.5;
        p.vz = (Math.random() - 0.5) * 4.5;
        p.life = 1.8 + Math.random() * 0.8;
      }
    },
    update(dt: number) {
      let anyUpdated = false;
      for (let i = 0; i < MAX_PARTICLES; i++) {
        const p = pState[i];
        if (!p.active) continue;
        anyUpdated = true;
        p.life -= dt;
        p.vy -= 9.5 * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        if (p.life <= 0 || p.y < 0.05) {
          p.active = false;
          dummy.scale.setScalar(0);
          dummy.position.set(0, -10, 0);
        } else {
          dummy.position.set(p.x, p.y, p.z);
          dummy.rotation.set(p.life * 4, p.life * 3, 0);
          dummy.scale.setScalar(1);
        }
        dummy.updateMatrix();
        partInst.setMatrixAt(i, dummy.matrix);
      }
      if (anyUpdated) {
        partInst.instanceMatrix.needsUpdate = true;
      }
    },
  };

  return { root, clickables, beaconMesh, celebrationParticles };
}
