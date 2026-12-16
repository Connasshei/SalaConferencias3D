import * as THREE from 'three';
import type { AvatarConfig, TeamRole } from '../shared/types';
import {
  createContactShadowTexture,
  createFaceTexture,
  createMicBadgeTexture,
  createNameplateTexture,
} from './textures';

export interface AvatarRig {
  group: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  headGroup: THREE.Group;
  voiceRing: THREE.Mesh;
  nameplate: THREE.Sprite;
  micBadge: THREE.Sprite;
  materials: {
    skin: THREE.MeshStandardMaterial;
    shirt: THREE.MeshStandardMaterial;
    pants: THREE.MeshStandardMaterial;
    hair: THREE.MeshStandardMaterial;
  };
  accessories: Record<AvatarConfig['accessory'], THREE.Object3D | null>;
}

let sharedFaceTex: THREE.CanvasTexture | null = null;
let sharedShadowTex: THREE.CanvasTexture | null = null;
let sharedMicBadgeTex: THREE.CanvasTexture | null = null;

function getSharedTextures() {
  if (!sharedFaceTex) sharedFaceTex = createFaceTexture();
  if (!sharedShadowTex) sharedShadowTex = createContactShadowTexture();
  if (!sharedMicBadgeTex) sharedMicBadgeTex = createMicBadgeTexture();
  return { faceTex: sharedFaceTex, shadowTex: sharedShadowTex, micBadgeTex: sharedMicBadgeTex };
}

export function buildRobloxAvatar(
  config: AvatarConfig,
  name: string,
  role: TeamRole,
  isSelf: boolean,
  voiceActive: boolean
): AvatarRig {
  const { faceTex, shadowTex, micBadgeTex } = getSharedTextures();
  const group = new THREE.Group();

  const skinMat = new THREE.MeshStandardMaterial({
    color: config.skinColor,
    roughness: 0.55,
    metalness: 0.02,
  });
  const shirtMat = new THREE.MeshStandardMaterial({
    color: config.shirtColor,
    roughness: 0.65,
    metalness: 0.05,
  });
  const pantsMat = new THREE.MeshStandardMaterial({
    color: config.pantsColor,
    roughness: 0.85,
    metalness: 0.05,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: config.hairColor,
    roughness: 0.72,
    metalness: 0.04,
  });
  const shoeMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.32,
    metalness: 0.15,
  });
  const accentMetalMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.22,
    metalness: 0.82,
  });

  // Ground contact shadow disc (bottom-center pivot y = 0.015)
  const shadowDisc = new THREE.Mesh(
    new THREE.CircleGeometry(0.65, 24),
    new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
    })
  );
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.015;
  group.add(shadowDisc);

  // Voice / selection ring on floor
  const voiceRing = new THREE.Mesh(
    new THREE.RingGeometry(0.56, 0.68, 32),
    new THREE.MeshBasicMaterial({
      color: isSelf ? 0x2563eb : 0x16a34a,
      transparent: true,
      opacity: voiceActive || isSelf ? 0.85 : 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  voiceRing.rotation.x = -Math.PI / 2;
  voiceRing.position.y = 0.022;
  voiceRing.userData.baseOpacity = voiceActive || isSelf ? 0.85 : 0;
  group.add(voiceRing);

  // Left & Right Legs (hip pivot at y = 0.75)
  const legGeo = new THREE.BoxGeometry(0.34, 0.62, 0.36);
  const shoeGeo = new THREE.BoxGeometry(0.36, 0.14, 0.42);

  const leftLeg = new THREE.Group();
  leftLeg.position.set(-0.2, 0.74, 0);
  const leftLegMesh = new THREE.Mesh(legGeo, pantsMat);
  leftLegMesh.position.y = -0.31;
  leftLegMesh.castShadow = true;
  const leftShoe = new THREE.Mesh(shoeGeo, shoeMat);
  leftShoe.position.set(0, -0.67, 0.03);
  leftShoe.castShadow = true;
  leftLeg.add(leftLegMesh, leftShoe);
  group.add(leftLeg);

  const rightLeg = new THREE.Group();
  rightLeg.position.set(0.2, 0.74, 0);
  const rightLegMesh = new THREE.Mesh(legGeo, pantsMat);
  rightLegMesh.position.y = -0.31;
  rightLegMesh.castShadow = true;
  const rightShoe = new THREE.Mesh(shoeGeo, shoeMat);
  rightShoe.position.set(0, -0.67, 0.03);
  rightShoe.castShadow = true;
  rightLeg.add(rightLegMesh, rightShoe);
  group.add(rightLeg);

  // Primary Torso + Lanyard Badge (Roblox blocky silhouette)
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.84, 0.42), shirtMat);
  torso.position.y = 1.16;
  torso.castShadow = true;
  torso.receiveShadow = true;
  group.add(torso);

  const collar = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.08, 0.44), accentMetalMat);
  collar.position.set(0, 1.56, 0);
  group.add(collar);

  const badge = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.22, 0.04),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.2, metalness: 0.3 })
  );
  badge.position.set(0.2, 1.24, 0.22);
  group.add(badge);

  // Left & Right Arms (shoulder pivot at y = 1.52)
  const armGeo = new THREE.BoxGeometry(0.26, 0.62, 0.28);
  const handGeo = new THREE.BoxGeometry(0.24, 0.16, 0.24);

  const leftArm = new THREE.Group();
  leftArm.position.set(-0.56, 1.52, 0);
  const lArmMesh = new THREE.Mesh(armGeo, shirtMat);
  lArmMesh.position.y = -0.28;
  lArmMesh.castShadow = true;
  const lHand = new THREE.Mesh(handGeo, skinMat);
  lHand.position.y = -0.64;
  leftArm.add(lArmMesh, lHand);
  group.add(leftArm);

  const rightArm = new THREE.Group();
  rightArm.position.set(0.56, 1.52, 0);
  const rArmMesh = new THREE.Mesh(armGeo, shirtMat);
  rArmMesh.position.y = -0.28;
  rArmMesh.castShadow = true;
  const rHand = new THREE.Mesh(handGeo, skinMat);
  rHand.position.y = -0.64;
  rightArm.add(rArmMesh, rHand);
  group.add(rightArm);

  // Head Group (Roblox blocky head with stud + face decal + hair + accessories)
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.88, 0);

  const headMesh = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.56, 0.56), skinMat);
  headMesh.castShadow = true;
  headGroup.add(headMesh);

  // Face plane (+Z forward)
  const facePlane = new THREE.Mesh(
    new THREE.PlaneGeometry(0.46, 0.46),
    new THREE.MeshBasicMaterial({ map: faceTex, transparent: true })
  );
  facePlane.position.z = 0.285;
  headGroup.add(facePlane);

  // Hair Crown + Bangs
  const hairTop = new THREE.Mesh(new THREE.BoxGeometry(0.60, 0.16, 0.60), hairMat);
  hairTop.position.set(0, 0.28, -0.01);
  const hairBack = new THREE.Mesh(new THREE.BoxGeometry(0.60, 0.34, 0.14), hairMat);
  hairBack.position.set(0, 0.08, -0.25);
  headGroup.add(hairTop, hairBack);

  // Accessories (toggleable by config.accessory)
  const glassesGroup = new THREE.Group();
  const lensMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.15, metalness: 0.7 });
  const leftRim = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.11, 0.04), lensMat);
  leftRim.position.set(-0.12, 0.04, 0.30);
  const rightRim = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.11, 0.04), lensMat);
  rightRim.position.set(0.12, 0.04, 0.30);
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.03, 0.03), lensMat);
  bridge.position.set(0, 0.05, 0.30);
  glassesGroup.add(leftRim, rightRim, bridge);
  headGroup.add(glassesGroup);

  const headphonesGroup = new THREE.Group();
  const hpMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.25, metalness: 0.5 });
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.035, 8, 20, Math.PI), hpMat);
  band.position.set(0, 0.18, 0);
  const earL = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.08, 12), hpMat);
  earL.rotation.z = Math.PI / 2;
  earL.position.set(-0.31, 0.02, 0);
  const earR = earL.clone();
  earR.position.set(0.31, 0.02, 0);
  headphonesGroup.add(band, earL, earR);
  headGroup.add(headphonesGroup);

  const capGroup = new THREE.Group();
  const capMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.6, metalness: 0.1 });
  const capDome = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.16, 0.62), capMat);
  capDome.position.set(0, 0.32, 0);
  const capBrim = new THREE.Mesh(new THREE.BoxGeometry(0.60, 0.05, 0.28), capMat);
  capBrim.position.set(0, 0.25, 0.38);
  capGroup.add(capDome, capBrim);
  headGroup.add(capGroup);

  const visorGroup = new THREE.Group();
  const visorMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    roughness: 0.1,
    metalness: 0.4,
    transparent: true,
    opacity: 0.78,
  });
  const visorShield = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.16, 0.08), visorMat);
  visorShield.position.set(0, 0.04, 0.30);
  visorGroup.add(visorShield);
  headGroup.add(visorGroup);

  group.add(headGroup);

  const accessories: AvatarRig['accessories'] = {
    none: null,
    glasses: glassesGroup,
    headphones: headphonesGroup,
    cap: capGroup,
    visor: visorGroup,
  };

  for (const [key, obj] of Object.entries(accessories)) {
    if (obj) obj.visible = key === config.accessory;
  }

  // Nameplate Sprite above avatar
  const nameplateTex = createNameplateTexture(name, role, isSelf, voiceActive);
  const nameplate = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: nameplateTex, transparent: true, depthTest: false })
  );
  nameplate.position.set(0, 2.72, 0);
  nameplate.scale.set(2.2, 0.55, 1);
  group.add(nameplate);

  // Small mic badge above the nameplate, shown only while the player is speaking
  const micBadge = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: micBadgeTex, transparent: true, depthTest: false })
  );
  micBadge.position.set(0, 3.22, 0);
  micBadge.scale.set(0.52, 0.52, 1);
  micBadge.visible = false;
  group.add(micBadge);

  return {
    group,
    leftLeg,
    rightLeg,
    leftArm,
    rightArm,
    headGroup,
    voiceRing,
    nameplate,
    micBadge,
    materials: {
      skin: skinMat,
      shirt: shirtMat,
      pants: pantsMat,
      hair: hairMat,
    },
    accessories,
  };
}

export function updateAvatarAppearance(
  rig: AvatarRig,
  config: AvatarConfig,
  name: string,
  role: TeamRole,
  isSelf: boolean,
  voiceActive: boolean
) {
  rig.materials.skin.color.set(config.skinColor);
  rig.materials.shirt.color.set(config.shirtColor);
  rig.materials.pants.color.set(config.pantsColor);
  rig.materials.hair.color.set(config.hairColor);

  for (const [key, obj] of Object.entries(rig.accessories)) {
    if (obj) obj.visible = key === config.accessory;
  }

  const ringMat = rig.voiceRing.material as THREE.MeshBasicMaterial;
  ringMat.color.setHex(voiceActive ? 0x16a34a : isSelf ? 0x2563eb : 0x64748b);
  ringMat.opacity = voiceActive || isSelf ? 0.85 : 0;
  rig.voiceRing.userData.baseOpacity = ringMat.opacity;

  const spriteMat = rig.nameplate.material as THREE.SpriteMaterial;
  spriteMat.map?.dispose();
  spriteMat.map = createNameplateTexture(name, role, isSelf, voiceActive);
  spriteMat.needsUpdate = true;
}

export function animateRobloxAvatar(
  rig: AvatarRig,
  moveSpeed: number,
  elapsed: number,
  voiceActive: boolean,
  heightY = 0,
  speaking = false
) {
  const isAirborne = heightY > 0.05;
  const isMoving = moveSpeed > 0.15;

  if (isAirborne) {
    rig.leftLeg.rotation.x = 0.25;
    rig.rightLeg.rotation.x = -0.25;
    rig.leftArm.rotation.x = -0.65;
    rig.rightArm.rotation.x = -0.65;
    rig.headGroup.position.y = 1.9;
  } else {
    const swing = isMoving ? Math.sin(elapsed * 9.5) * 0.55 : 0;
    rig.leftLeg.rotation.x = swing;
    rig.rightLeg.rotation.x = -swing;
    rig.leftArm.rotation.x = -swing * 0.8;
    rig.rightArm.rotation.x = swing * 0.8;
    rig.headGroup.position.y =
      1.88 + (isMoving ? Math.abs(Math.sin(elapsed * 9.5)) * 0.05 : Math.sin(elapsed * 2) * 0.015);
  }

  const ringMat = rig.voiceRing.material as THREE.MeshBasicMaterial;
  const baseOpacity =
    typeof rig.voiceRing.userData.baseOpacity === 'number'
      ? rig.voiceRing.userData.baseOpacity
      : ringMat.opacity;

  rig.micBadge.visible = speaking;

  if (speaking) {
    const pulse = 1 + Math.sin(elapsed * 6) * 0.08;
    rig.voiceRing.scale.set(pulse, pulse, 1);
    ringMat.color.setHex(0x16a34a);
    ringMat.opacity = 0.68 + (Math.sin(elapsed * 6) + 1) * 0.15;
    rig.micBadge.position.y = 3.22 + Math.sin(elapsed * 5) * 0.04;
  } else if (voiceActive) {
    const pulse = 1 + Math.sin(elapsed * 6) * 0.08;
    rig.voiceRing.scale.set(pulse, pulse, 1);
    ringMat.opacity = baseOpacity;
    rig.micBadge.position.y = 3.22;
  } else {
    rig.voiceRing.scale.set(1, 1, 1);
    ringMat.opacity = baseOpacity;
    rig.micBadge.position.y = 3.22;
  }
}
