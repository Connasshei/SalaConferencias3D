import type { ConnectedActor, SimulationSession } from './types';

export interface BoxCollider {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export const OFFICE_BOUNDS = {
  minX: -21.2,
  maxX: 21.2,
  minZ: -18.2,
  maxZ: 18.2,
};

export const AVATAR_RADIUS = 0.45;

// Matches architectural glass partitions and main furniture in officeBuilder.ts,
// keeping wide >= 4.5m open corridors between all 5 rooms so avatars walk freely everywhere.
export const OFFICE_COLLIDERS: BoxCollider[] = [
  // Interior glass partitions (wide center & outer doorways preserved)
  { minX: -17.5, maxX: -6.5, minZ: -2.65, maxZ: -2.35 },
  { minX: 6.5, maxX: 17.5, minZ: -2.65, maxZ: -2.35 },
  { minX: -17.5, maxX: -6.5, minZ: 2.35, maxZ: 2.65 },
  { minX: 6.5, maxX: 17.5, minZ: 2.35, maxZ: 2.65 },
  // Reception desk (center: 0, -2.2, size: 3.6 x 1.2)
  { minX: -1.8, maxX: 1.8, minZ: -2.8, maxZ: -1.6 },
  // Conference table (-12, -10, size: 5.6 x 2.4)
  { minX: -14.8, maxX: -9.2, minZ: -11.2, maxZ: -8.8 },
  // Crisis table (12, -10, size: 4.8 x 2.2)
  { minX: 9.6, maxX: 14.4, minZ: -11.1, maxZ: -8.9 },
  // Cafe counter (-12, 13.5, size: 4.2 x 1.1) & Cafe table (-12, 9.2, size: 2.0 x 2.0)
  { minX: -14.1, maxX: -9.9, minZ: 12.95, maxZ: 14.05 },
  { minX: -13.0, maxX: -11.0, minZ: 8.2, maxZ: 10.2 },
  // Arena pedestal (12, 10, radius ~1.0)
  { minX: 10.9, maxX: 13.1, minZ: 8.9, maxZ: 11.1 },
];

/**
 * Resolves free movement across the entire office map using Minimum Translation Vector (MTV)
 * push-out so avatars slide effortlessly along walls/tables and NEVER deadlock or respawn.
 */
export function resolveAvatarMovement(
  _curX: number,
  _curZ: number,
  targetX: number,
  targetZ: number
): { x: number; z: number } {
  let x = Math.max(OFFICE_BOUNDS.minX, Math.min(OFFICE_BOUNDS.maxX, targetX));
  let z = Math.max(OFFICE_BOUNDS.minZ, Math.min(OFFICE_BOUNDS.maxZ, targetZ));

  // Two solver iterations handle corners cleanly
  for (let iter = 0; iter < 2; iter++) {
    for (const box of OFFICE_COLLIDERS) {
      const exMinX = box.minX - AVATAR_RADIUS;
      const exMaxX = box.maxX + AVATAR_RADIUS;
      const exMinZ = box.minZ - AVATAR_RADIUS;
      const exMaxZ = box.maxZ + AVATAR_RADIUS;

      if (x > exMinX && x < exMaxX && z > exMinZ && z < exMaxZ) {
        const penLeft = x - exMinX;
        const penRight = exMaxX - x;
        const penTop = z - exMinZ;
        const penBottom = exMaxZ - z;
        const minPen = Math.min(penLeft, penRight, penTop, penBottom);

        if (minPen === penLeft) x = exMinX;
        else if (minPen === penRight) x = exMaxX;
        else if (minPen === penTop) z = exMinZ;
        else z = exMaxZ;
      }
    }
    x = Math.max(OFFICE_BOUNDS.minX, Math.min(OFFICE_BOUNDS.maxX, x));
    z = Math.max(OFFICE_BOUNDS.minZ, Math.min(OFFICE_BOUNDS.maxZ, z));
  }

  return { x, z };
}

export const JUMP_VELOCITY = 6.2;
export const GRAVITY = 18.0;

export function stepAvatarJump(
  y: number,
  vy: number,
  jumpRequested: boolean,
  dt: number
): { y: number; vy: number; grounded: boolean } {
  let nextY = Math.max(0, y);
  let nextVy = vy;

  if (nextY <= 0.0001 && jumpRequested) {
    nextVy = JUMP_VELOCITY;
  }

  if (nextY > 0 || nextVy > 0) {
    const safeDt = Math.max(0, Math.min(dt, 0.05));
    nextVy -= GRAVITY * safeDt;
    nextY += nextVy * safeDt;
    if (nextY <= 0) {
      return { y: 0, vy: 0, grounded: true };
    }
    return { y: nextY, vy: nextVy, grounded: false };
  }

  return { y: 0, vy: 0, grounded: true };
}

export const PROXIMITY_FULL_DIST = 2.5;
export const PROXIMITY_MAX_DIST = 11.0;

export type AudioMixReason =
  | 'waiting_room'
  | 'direct_private'
  | 'direct_blocked'
  | 'admin_all'
  | 'admin_selected'
  | 'admin_muted'
  | 'leader_monitor'
  | 'global'
  | 'proximity'
  | 'proximity_out_of_range'
  | 'same_room'
  | 'different_room';

export interface AudioActorContext {
  clientId?: string;
  role: ConnectedActor['role'];
  teamRole?: ConnectedActor['teamRole'];
  room: ConnectedActor['room'];
  x?: number;
  z?: number;
  voiceChannel: ConnectedActor['voiceChannel'];
  directTargetClientId?: string | null;
  listenMode?: ConnectedActor['listenMode'];
  listenTargetClientIds?: string[];
}

export interface PeerAudioMix {
  canHear: boolean;
  volume: number;
  distanceMeters: number | null;
  reason: AudioMixReason;
}

/**
 * Computes selective audio routing and spatial proximity volume between local and remote actors:
 * - Admin: listens to all participants ('all'/'default') or only chosen IDs ('selected').
 * - Direct 1-on-1 channel: private between initiator and chosen target (unless Admin monitors all).
 * - Waiting room ('sala_espera'): all actors hear each other at full volume.
 * - Leader ('Líder de Proyecto'): can toggle 'all' to listen to every player across rooms.
 * - Proximity ('proximity'): full volume <= 2.5m, smooth linear fade to 11.0m, muted >= 11.0m.
 * - Room ('room'): same room only.
 */
export function computePeerAudioMix(
  self: AudioActorContext,
  peer: AudioActorContext,
  sessionStatus: SimulationSession['status']
): PeerAudioMix {
  const hasCoords =
    typeof self.x === 'number' &&
    Number.isFinite(self.x) &&
    typeof self.z === 'number' &&
    Number.isFinite(self.z) &&
    typeof peer.x === 'number' &&
    Number.isFinite(peer.x) &&
    typeof peer.z === 'number' &&
    Number.isFinite(peer.z);

  const distanceMeters = hasCoords
    ? Number(Math.hypot((self.x as number) - (peer.x as number), (self.z as number) - (peer.z as number)).toFixed(2))
    : null;

  // 1. Admin listening controls ('all' vs 'selected')
  if (self.role === 'admin') {
    if (self.listenMode === 'selected') {
      const allowed = Boolean(peer.clientId && self.listenTargetClientIds?.includes(peer.clientId));
      return {
        canHear: allowed,
        volume: allowed ? 1 : 0,
        distanceMeters,
        reason: allowed ? 'admin_selected' : 'admin_muted',
      };
    }
    if (self.directTargetClientId && peer.clientId === self.directTargetClientId) {
      return { canHear: true, volume: 1, distanceMeters, reason: 'direct_private' };
    }
    return { canHear: true, volume: 1, distanceMeters, reason: 'admin_all' };
  }

  // 2. Incoming private 1-on-1 direct message from a remote peer (Leader or Admin)
  if (peer.directTargetClientId) {
    if (self.clientId && peer.directTargetClientId === self.clientId) {
      return { canHear: true, volume: 1, distanceMeters, reason: 'direct_private' };
    }
    return { canHear: false, volume: 0, distanceMeters, reason: 'direct_blocked' };
  }

  // 3. Outgoing 1-on-1 focus initiated by self (e.g. Leader speaking directly to a chosen player)
  if (self.directTargetClientId) {
    if (peer.clientId && self.directTargetClientId === peer.clientId) {
      return { canHear: true, volume: 1, distanceMeters, reason: 'direct_private' };
    }
    if (
      self.role === 'player' &&
      self.teamRole === 'Líder de Proyecto' &&
      self.listenMode === 'all' &&
      peer.role === 'player'
    ) {
      return { canHear: true, volume: 0.55, distanceMeters, reason: 'leader_monitor' };
    }
    return { canHear: false, volume: 0, distanceMeters, reason: 'direct_blocked' };
  }

  // 4. Waiting room allows open audio check among all connected participants
  if (sessionStatus === 'sala_espera') {
    return { canHear: true, volume: 1, distanceMeters, reason: 'waiting_room' };
  }

  // 5. Global broadcast channel
  if (self.voiceChannel === 'global' || peer.voiceChannel === 'global') {
    return { canHear: true, volume: 1, distanceMeters, reason: 'global' };
  }

  // 6. Leader monitor mode: listen to all players across the entire office
  if (
    self.role === 'player' &&
    self.teamRole === 'Líder de Proyecto' &&
    self.listenMode === 'all' &&
    peer.role === 'player'
  ) {
    return { canHear: true, volume: 0.9, distanceMeters, reason: 'leader_monitor' };
  }

  // 7. Spatial proximity voice chat between players
  if (self.voiceChannel === 'proximity') {
    if (distanceMeters !== null) {
      if (distanceMeters <= PROXIMITY_FULL_DIST) {
        return { canHear: true, volume: 1, distanceMeters, reason: 'proximity' };
      }
      if (distanceMeters < PROXIMITY_MAX_DIST) {
        const ratio =
          1 - (distanceMeters - PROXIMITY_FULL_DIST) / (PROXIMITY_MAX_DIST - PROXIMITY_FULL_DIST);
        return {
          canHear: true,
          volume: Number(Math.max(0.12, Math.min(1, ratio)).toFixed(2)),
          distanceMeters,
          reason: 'proximity',
        };
      }
      return {
        canHear: false,
        volume: 0,
        distanceMeters,
        reason: 'proximity_out_of_range',
      };
    }
  }

  // 8. Room-based isolation fallback
  const sameRoom = self.room === peer.room;
  return {
    canHear: sameRoom,
    volume: sameRoom ? 0.95 : 0,
    distanceMeters,
    reason: sameRoom ? 'same_room' : 'different_room',
  };
}

export function shouldHearPeer(
  self: AudioActorContext,
  peer: AudioActorContext,
  sessionStatus: SimulationSession['status']
): boolean {
  return computePeerAudioMix(self, peer, sessionStatus).canHear;
}
