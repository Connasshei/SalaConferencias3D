import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ArrowUp, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import type { PlayerProfile, RoomId } from '../shared/types';
import { inferRoomFromPosition, ROOM_METADATA } from '../shared/leadershipEngine';
import { resolveAvatarMovement, stepAvatarJump } from '../shared/officePhysics';
import {
  animateRobloxAvatar,
  buildRobloxAvatar,
  updateAvatarAppearance,
  type AvatarRig,
} from '../three/avatarBuilder';
import { buildOfficeWorld } from '../three/officeBuilder';

interface OfficeViewport3DProps {
  players: PlayerProfile[];
  currentPlayerId: string;
  speakingPlayerIds: string[];
  cameraFocusRoom: RoomId | null;
  cameraFocusNonce?: number;
  celebrationTriggerCount: number;
  isSpectatorMode: boolean;
  onMoveLocalPlayer: (x: number, z: number, yaw: number, y?: number) => void;
  onRoomChange: (room: RoomId) => void;
}

const _vec3 = new THREE.Vector3();
const _targetCam = new THREE.Vector3();
const _targetLook = new THREE.Vector3();

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export function OfficeViewport3D({
  players,
  currentPlayerId,
  speakingPlayerIds,
  cameraFocusRoom,
  cameraFocusNonce = 0,
  celebrationTriggerCount,
  isSpectatorMode,
  onMoveLocalPlayer,
  onRoomChange,
}: OfficeViewport3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [zoomLabel, setZoomLabel] = useState(125);

  const propsRef = useRef({
    players,
    currentPlayerId,
    speakingPlayerIds,
    cameraFocusRoom,
    cameraFocusNonce,
    isSpectatorMode,
    onMoveLocalPlayer,
    onRoomChange,
  });
  propsRef.current = {
    players,
    currentPlayerId,
    speakingPlayerIds,
    cameraFocusRoom,
    cameraFocusNonce,
    isSpectatorMode,
    onMoveLocalPlayer,
    onRoomChange,
  };

  const celebrationRef = useRef<(() => void) | null>(null);
  const zoomControlRef = useRef<{ adjust: (delta: number) => void; reset: () => void } | null>(null);
  const spectatorGoalRef = useRef<{ cam: THREE.Vector3; look: THREE.Vector3 } | null>(null);

  useEffect(() => {
    if (celebrationTriggerCount > 0 && celebrationRef.current) {
      celebrationRef.current();
    }
  }, [celebrationTriggerCount]);

  // Trigger a one-shot camera transition ONLY when facilitator explicitly clicks a room preset
  useEffect(() => {
    if (!isSpectatorMode) return;
    if (cameraFocusRoom) {
      const roomMeta = ROOM_METADATA[cameraFocusRoom];
      spectatorGoalRef.current = {
        cam: new THREE.Vector3(roomMeta.centerX, 15, roomMeta.centerZ + 17),
        look: new THREE.Vector3(roomMeta.centerX, 0.8, roomMeta.centerZ),
      };
    } else {
      spectatorGoalRef.current = {
        cam: new THREE.Vector3(0, 30, 34),
        look: new THREE.Vector3(0, 0, 0),
      };
    }
  }, [cameraFocusRoom, cameraFocusNonce, isSpectatorMode]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;
    const containerEl: HTMLDivElement = container;

    const isSoftwareGl = detectSoftwareGl();
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const width = container.clientWidth || 1280;
    const height = container.clientHeight || 720;
    renderer.setSize(width, height);
    renderer.domElement.tabIndex = 0;
    renderer.domElement.style.outline = 'none';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf1f5f9);
    scene.fog = new THREE.Fog(0xf1f5f9, 58, 150);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    scene.environment = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(48, width / height, 0.2, 200);
    camera.position.set(0, 14.2, 18.0);
    camera.lookAt(0, 1.2, 0);

    // Free OrbitControls for Facilitator / Spectator mode (allows zooming far out & panning anywhere)
    const orbitControls = new OrbitControls(camera, renderer.domElement);
    orbitControls.enableDamping = true;
    orbitControls.dampingFactor = 0.08;
    orbitControls.minDistance = 6;
    orbitControls.maxDistance = 95;
    orbitControls.maxPolarAngle = Math.PI / 2 - 0.05;
    orbitControls.screenSpacePanning = false;
    orbitControls.enabled = propsRef.current.isSpectatorMode;
    orbitControls.addEventListener('start', () => {
      // Immediately yield camera control to the facilitator as soon as they drag or wheel
      spectatorGoalRef.current = null;
    });

    // 3-point warm/cool daylight architectural lighting
    const hemiLight = new THREE.HemisphereLight(0xdbeafe, 0x64748b, 0.88);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff7ed, 1.35);
    keyLight.position.set(16, 26, 14);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -26;
    keyLight.shadow.camera.right = 26;
    keyLight.shadow.camera.top = 26;
    keyLight.shadow.camera.bottom = -26;
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 72;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xe0f2fe, 0.45);
    rimLight.position.set(-18, 14, -16);
    scene.add(rimLight);

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const officeWorld = buildOfficeWorld(maxAniso, isSoftwareGl);
    scene.add(officeWorld.root);

    celebrationRef.current = () => {
      const target = ROOM_METADATA.lounge;
      officeWorld.celebrationParticles.trigger(target.centerX, target.centerZ);
    };

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const avatarMap = new Map<
      string,
      {
        rig: AvatarRig;
        x: number;
        y: number;
        z: number;
        yaw: number;
        targetX: number;
        targetY: number;
        targetZ: number;
        targetYaw: number;
        signature: string;
      }
    >();

    const initialSelf = propsRef.current.players.find(
      (p) => p.id === propsRef.current.currentPlayerId
    );
    const localPos = {
      x: initialSelf?.x ?? 0,
      y: initialSelf?.y ?? 0,
      vy: 0,
      z: initialSelf?.z ?? 2.2,
      yaw: initialSelf?.yaw ?? 0,
      jumpQueued: false,
      lastRoom: initialSelf?.room ?? ('lobby' as RoomId),
      lastPlayerId: propsRef.current.currentPlayerId,
      lastTeleportSeq: initialSelf?.teleportSeq ?? 0,
      clickTarget: null as { x: number; z: number } | null,
      lastSentAt: 0,
      lastAttrAt: 0,
      playerZoom: 1.25, // Wider default range (1.0 = ~11m, 1.25 = ~14.2m, up to 2.6 = ~30m)
      playerOrbitYaw: 0,
    };

    zoomControlRef.current = {
      adjust: (delta: number) => {
        if (propsRef.current.isSpectatorMode) {
          const offset = camera.position.clone().sub(orbitControls.target);
          const nextLen = THREE.MathUtils.clamp(offset.length() * (delta > 0 ? 1.2 : 0.84), 6, 95);
          offset.setLength(nextLen);
          camera.position.copy(orbitControls.target).add(offset);
          spectatorGoalRef.current = null;
          setZoomLabel(Math.round((nextLen / 24) * 100));
        } else {
          localPos.playerZoom = THREE.MathUtils.clamp(localPos.playerZoom + delta, 0.65, 2.6);
          setZoomLabel(Math.round(localPos.playerZoom * 100));
        }
      },
      reset: () => {
        if (propsRef.current.isSpectatorMode) {
          spectatorGoalRef.current = {
            cam: new THREE.Vector3(0, 30, 34),
            look: new THREE.Vector3(0, 0, 0),
          };
          setZoomLabel(125);
        } else {
          localPos.playerZoom = 1.25;
          localPos.playerOrbitYaw = 0;
          setZoomLabel(125);
        }
      },
    };

    const keys = new Set<string>();
    const isTypingTarget = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isTypingTarget(document.activeElement)) {
        (document.activeElement as HTMLElement).blur();
        renderer.domElement.focus({ preventScroll: true });
        return;
      }
      if (isTypingTarget(e.target) || isTypingTarget(document.activeElement)) return;
      keys.add(e.code);
      if (e.code === 'Space') {
        localPos.jumpQueued = true;
      }
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        if (document.activeElement === renderer.domElement) {
          e.preventDefault();
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      keys.delete(e.code);
    };
    const clearKeys = () => {
      keys.clear();
      localPos.jumpQueued = false;
    };
    const triggerJump = () => {
      localPos.jumpQueued = true;
    };
    const focusCanvas = () => {
      keys.clear();
      if (document.activeElement instanceof HTMLElement && document.activeElement !== renderer.domElement) {
        document.activeElement.blur();
      }
      renderer.domElement.focus({ preventScroll: true });
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearKeys);
    window.addEventListener('impulsa:clear-keys', clearKeys);
    window.addEventListener('impulsa:focus-canvas', focusCanvas);
    window.addEventListener('impulsa:jump', triggerJump);

    const onVisibility = () => {
      if (document.hidden) keys.clear();
    };
    document.addEventListener('visibilitychange', onVisibility);

    // Mouse wheel zoom out/in for player camera
    const onWheel = (e: WheelEvent) => {
      if (propsRef.current.isSpectatorMode) {
        spectatorGoalRef.current = null;
        return; // OrbitControls handles spectator wheel cleanly
      }
      e.preventDefault();
      const step = e.deltaY > 0 ? 0.14 : -0.14;
      localPos.playerZoom = THREE.MathUtils.clamp(localPos.playerZoom + step, 0.65, 2.6);
      setZoomLabel(Math.round(localPos.playerZoom * 100));
    };
    renderer.domElement.addEventListener('wheel', onWheel, { passive: false });

    // Click-to-move + auto-blur any text input when returning to canvas
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    const onPointerDown = (e: PointerEvent) => {
      if (document.activeElement instanceof HTMLElement && document.activeElement !== renderer.domElement) {
        document.activeElement.blur();
      }
      renderer.domElement.focus({ preventScroll: true });

      if (propsRef.current.isSpectatorMode || e.button !== 0) return;
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(officeWorld.clickables, false);
      if (hits.length > 0) {
        const pt = hits[0].point;
        localPos.clickTarget = {
          x: THREE.MathUtils.clamp(pt.x, -21, 21),
          z: THREE.MathUtils.clamp(pt.z, -18, 18),
        };
      }
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(300, entry.contentRect.width);
        const h = Math.max(200, entry.contentRect.height);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
    });
    resizeObserver.observe(container);

    let frameId = 0;
    let disposed = false;
    let lastTimeMs = performance.now();
    let elapsed = 0;
    let prevSpectatorMode = propsRef.current.isSpectatorMode;

    function syncAvatars(dt: number, elapsedSec: number) {
      const {
        players: list,
        currentPlayerId: selfId,
        isSpectatorMode: spectator,
        speakingPlayerIds: speakingIds,
      } = propsRef.current;
      const speakingSet = new Set(speakingIds);
      const seen = new Set<string>();

      for (const p of list) {
        seen.add(p.id);
        const isSelf = !spectator && !!selfId && p.id === selfId;
        const isSpeaking = speakingSet.has(p.id);
        const sig = `${p.name}|${p.teamRole}|${p.avatar.skinColor}|${p.avatar.shirtColor}|${p.avatar.pantsColor}|${p.avatar.hairColor}|${p.avatar.accessory}|${isSelf}|${p.voiceActive}`;

        let entry = avatarMap.get(p.id);
        if (!entry) {
          const py = p.y ?? 0;
          const rig = buildRobloxAvatar(p.avatar, p.name, p.teamRole, isSelf, p.voiceActive);
          rig.group.position.set(p.x, py, p.z);
          rig.group.rotation.y = p.yaw;
          scene.add(rig.group);
          entry = {
            rig,
            x: p.x,
            y: py,
            z: p.z,
            yaw: p.yaw,
            targetX: p.x,
            targetY: py,
            targetZ: p.z,
            targetYaw: p.yaw,
            signature: sig,
          };
          avatarMap.set(p.id, entry);
        } else {
          if (entry.signature !== sig) {
            updateAvatarAppearance(entry.rig, p.avatar, p.name, p.teamRole, isSelf, p.voiceActive);
            entry.signature = sig;
          }
          if (!isSelf) {
            const dist = Math.hypot(p.x - entry.targetX, p.z - entry.targetZ);
            if (dist > 6) {
              entry.x = p.x;
              entry.z = p.z;
            }
            entry.targetX = p.x;
            entry.targetY = p.y ?? 0;
            entry.targetZ = p.z;
            entry.targetYaw = p.yaw;
          }
        }

        if (isSelf) {
          // ONLY sync localPos from server on player switch OR explicit server teleportSeq change!
          const seq = p.teleportSeq ?? 0;
          if (localPos.lastPlayerId !== selfId || seq !== localPos.lastTeleportSeq) {
            localPos.lastPlayerId = selfId;
            localPos.lastTeleportSeq = seq;
            localPos.x = p.x;
            localPos.y = p.y ?? 0;
            localPos.vy = 0;
            localPos.z = p.z;
            localPos.clickTarget = null;
          }
          const prevX = entry.x;
          const prevZ = entry.z;
          entry.x = localPos.x;
          entry.y = localPos.y;
          entry.z = localPos.z;
          entry.yaw = localPos.yaw;
          const spd = Math.hypot(entry.x - prevX, entry.z - prevZ) / Math.max(dt, 0.001);
          entry.rig.group.position.set(entry.x, entry.y, entry.z);
          entry.rig.group.rotation.y = entry.yaw;
          animateRobloxAvatar(entry.rig, spd, elapsedSec, p.voiceActive, entry.y, isSpeaking);
        } else {
          const prevX = entry.x;
          const prevZ = entry.z;
          const alpha = 1 - Math.exp(-10 * dt);
          const jumpAlpha = 1 - Math.exp(-18 * dt);
          entry.x = THREE.MathUtils.lerp(entry.x, entry.targetX, alpha);
          entry.y = THREE.MathUtils.lerp(entry.y, entry.targetY, jumpAlpha);
          entry.z = THREE.MathUtils.lerp(entry.z, entry.targetZ, alpha);
          entry.yaw = THREE.MathUtils.lerp(entry.yaw, entry.targetYaw, alpha);
          const spd = Math.hypot(entry.x - prevX, entry.z - prevZ) / Math.max(dt, 0.001);
          entry.rig.group.position.set(entry.x, entry.y, entry.z);
          entry.rig.group.rotation.y = entry.yaw;
          animateRobloxAvatar(entry.rig, spd, elapsedSec, p.voiceActive, entry.y, isSpeaking);
        }
      }

      for (const [id, entry] of avatarMap.entries()) {
        if (!seen.has(id)) {
          scene.remove(entry.rig.group);
          avatarMap.delete(id);
        }
      }
    }

    function stepMovementOrSpectatorPan(dt: number, nowMs: number) {
      if (propsRef.current.isSpectatorMode) {
        // Free WASD / Arrow panning across the entire office for Facilitator / Admin
        let px = 0;
        let pz = 0;
        if (keys.has('KeyW') || keys.has('ArrowUp')) pz -= 1;
        if (keys.has('KeyS') || keys.has('ArrowDown')) pz += 1;
        if (keys.has('KeyA') || keys.has('ArrowLeft')) px -= 1;
        if (keys.has('KeyD') || keys.has('ArrowRight')) px += 1;
        if (px !== 0 || pz !== 0) {
          spectatorGoalRef.current = null;
          const len = Math.hypot(px, pz);
          const panSpeed = 18 * dt;
          // Pan along camera forward/right projected on XZ plane
          const forward = _vec3.subVectors(orbitControls.target, camera.position);
          forward.y = 0;
          if (forward.lengthSq() > 0.001) forward.normalize();
          else forward.set(0, 0, -1);
          const right = new THREE.Vector3(-forward.z, 0, forward.x);
          const moveDelta = new THREE.Vector3()
            .addScaledVector(right, (px / len) * panSpeed)
            .addScaledVector(forward, (-pz / len) * panSpeed);
          orbitControls.target.add(moveDelta);
          camera.position.add(moveDelta);
        }
        return;
      }

      // Optional Q/E camera orbit rotation around player
      if (keys.has('KeyQ')) localPos.playerOrbitYaw -= 1.6 * dt;
      if (keys.has('KeyE')) localPos.playerOrbitYaw += 1.6 * dt;

      let dx = 0;
      let dz = 0;
      if (keys.has('KeyW') || keys.has('ArrowUp')) dz -= 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) dz += 1;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) dx -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) dx += 1;

      if (dx !== 0 || dz !== 0) {
        localPos.clickTarget = null;
        const len = Math.hypot(dx, dz);
        dx /= len;
        dz /= len;
        // Align movement with camera orbit yaw if rotated
        if (Math.abs(localPos.playerOrbitYaw) > 0.001) {
          const c = Math.cos(localPos.playerOrbitYaw);
          const s = Math.sin(localPos.playerOrbitYaw);
          const rx = dx * c + dz * s;
          const rz = -dx * s + dz * c;
          dx = rx;
          dz = rz;
        }
      } else if (localPos.clickTarget) {
        const tx = localPos.clickTarget.x - localPos.x;
        const tz = localPos.clickTarget.z - localPos.z;
        const dist = Math.hypot(tx, tz);
        if (dist < 0.25) {
          localPos.clickTarget = null;
        } else {
          dx = tx / dist;
          dz = tz / dist;
        }
      }

      const prevY = localPos.y;
      const wantJump = keys.has('Space') || localPos.jumpQueued;
      localPos.jumpQueued = false;
      const jumpRes = stepAvatarJump(localPos.y, localPos.vy, wantJump, dt);
      localPos.y = jumpRes.y;
      localPos.vy = jumpRes.vy;
      const verticalMoved = Math.abs(localPos.y - prevY) > 0.001 || (prevY > 0 && localPos.y === 0);

      if (dx !== 0 || dz !== 0) {
        const speed = 6.5;
        const next = resolveAvatarMovement(
          localPos.x,
          localPos.z,
          localPos.x + dx * speed * dt,
          localPos.z + dz * speed * dt
        );
        if (Math.hypot(next.x - localPos.x, next.z - localPos.z) < 0.002 && localPos.clickTarget) {
          localPos.clickTarget = null;
        }
        localPos.x = next.x;
        localPos.z = next.z;
        localPos.yaw = Math.atan2(dx, dz);

        const nextRoom = inferRoomFromPosition(localPos.x, localPos.z);
        if (nextRoom !== localPos.lastRoom) {
          localPos.lastRoom = nextRoom;
          propsRef.current.onRoomChange(nextRoom);
        }
      }

      const sendInterval = localPos.y > 0 ? 55 : 110;
      if ((dx !== 0 || dz !== 0 || verticalMoved) && nowMs - localPos.lastSentAt > sendInterval) {
        localPos.lastSentAt = nowMs;
        propsRef.current.onMoveLocalPlayer(localPos.x, localPos.z, localPos.yaw, localPos.y);
      }

      if (nowMs - localPos.lastAttrAt > 80) {
        localPos.lastAttrAt = nowMs;
        containerEl.dataset.playerX = localPos.x.toFixed(2);
        containerEl.dataset.playerY = localPos.y.toFixed(2);
        containerEl.dataset.playerZ = localPos.z.toFixed(2);
        containerEl.dataset.cameraZoom = localPos.playerZoom.toFixed(2);
      }
    }

    function afterDraw(cb: () => void) {
      if (disposed) return;
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) return;
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } else {
        frameId = window.setTimeout(cb, 80);
      }
    }

    function tick() {
      if (disposed) return;
      const nowMs = performance.now();
      const dt = Math.min((nowMs - lastTimeMs) / 1000, 0.05);
      lastTimeMs = nowMs;
      elapsed += dt;

      const spectator = propsRef.current.isSpectatorMode;
      if (spectator !== prevSpectatorMode) {
        prevSpectatorMode = spectator;
        orbitControls.enabled = spectator;
        if (spectator && !spectatorGoalRef.current) {
          spectatorGoalRef.current = {
            cam: new THREE.Vector3(0, 30, 34),
            look: new THREE.Vector3(0, 0, 0),
          };
        }
      }

      stepMovementOrSpectatorPan(dt, nowMs);
      syncAvatars(dt, elapsed);

      officeWorld.beaconMesh.rotation.y += dt * 1.1;
      officeWorld.beaconMesh.position.y = 1.25 + Math.sin(elapsed * 2.2) * 0.14;
      officeWorld.celebrationParticles.update(dt);

      const camSmooth = 1 - Math.exp(-7.0 * dt);
      if (spectator) {
        if (spectatorGoalRef.current) {
          camera.position.lerp(spectatorGoalRef.current.cam, camSmooth);
          orbitControls.target.lerp(spectatorGoalRef.current.look, camSmooth);
          if (
            camera.position.distanceTo(spectatorGoalRef.current.cam) < 0.25 &&
            orbitControls.target.distanceTo(spectatorGoalRef.current.look) < 0.25
          ) {
            spectatorGoalRef.current = null;
          }
        }
        orbitControls.update();
        if (nowMs - localPos.lastAttrAt > 120) {
          localPos.lastAttrAt = nowMs;
          containerEl.dataset.cameraDistance = camera.position
            .distanceTo(orbitControls.target)
            .toFixed(2);
        }
      } else {
        const baseY = 11.4 * localPos.playerZoom;
        const baseR = 14.4 * localPos.playerZoom;
        const sinY = Math.sin(localPos.playerOrbitYaw);
        const cosY = Math.cos(localPos.playerOrbitYaw);
        _targetCam.set(localPos.x + baseR * sinY, baseY, localPos.z + baseR * cosY);
        _targetLook.set(localPos.x, 1.3 + localPos.y * 0.45, localPos.z);
        camera.position.lerp(_targetCam, camSmooth);
        _vec3.copy(_targetLook);
        camera.lookAt(_vec3);
      }

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    syncAvatars(0.016, 0);
    renderer.render(scene, camera);

    if (isSoftwareGl) {
      afterDraw(tick);
    } else {
      frameId = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      orbitControls.dispose();
      resizeObserver.disconnect();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearKeys);
      window.removeEventListener('impulsa:clear-keys', clearKeys);
      window.removeEventListener('impulsa:focus-canvas', focusCanvas);
      window.removeEventListener('impulsa:jump', triggerJump);
      document.removeEventListener('visibilitychange', onVisibility);
      renderer.domElement.removeEventListener('wheel', onWheel);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.dispose();
    };
  }, []);

  return (
    <div className="relative h-full w-full">
      <div
        ref={mountRef}
        data-testid="office-3d-canvas"
        className="h-full w-full select-none bg-slate-100"
      />
      {/* Compact camera zoom + jump controls */}
      <div className="absolute right-4 bottom-20 z-10 flex items-center gap-1 rounded-lg border border-slate-200 bg-white/95 p-1 shadow-sm">
        {!isSpectatorMode && (
          <button
            type="button"
            onClick={() => window.dispatchEvent(new Event('impulsa:jump'))}
            aria-label="Saltar"
            title="Saltar (Espacio)"
            className="mr-1 inline-flex h-7 items-center gap-1 rounded-md bg-blue-50 px-2 text-xs font-semibold text-blue-700 hover:bg-blue-100"
          >
            <ArrowUp className="h-3.5 w-3.5" />
            <span>Saltar</span>
          </button>
        )}
        <button
          type="button"
          onClick={() => zoomControlRef.current?.adjust(0.25)}
          aria-label="Alejar cámara"
          title="Alejar vista (más rango visual)"
          className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-700 hover:bg-slate-100"
        >
          <ZoomOut className="h-4 w-4" />
        </button>
        <span className="font-mono-tabular px-1.5 text-xs font-medium text-slate-600">
          {zoomLabel}%
        </span>
        <button
          type="button"
          onClick={() => zoomControlRef.current?.adjust(-0.25)}
          aria-label="Acercar cámara"
          title="Acercar vista"
          className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-700 hover:bg-slate-100"
        >
          <ZoomIn className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => zoomControlRef.current?.reset()}
          aria-label="Restablecer cámara"
          title="Restablecer vista"
          className="inline-flex h-7 w-7 items-center justify-center rounded-md text-slate-700 hover:bg-slate-100"
        >
          <RotateCcw className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
