import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computePeerAudioMix,
  resolveAvatarMovement,
  shouldHearPeer,
  stepAvatarJump,
} from './officePhysics';

test('resolveAvatarMovement allows walking freely across open corridors without respawning', () => {
  // Walk from Reception (0, 2.2) through the central corridor into Meeting (-10, -6)
  let pos = { x: 0, z: 2.2 };
  const steps = 40;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    pos = resolveAvatarMovement(pos.x, pos.z, -10 * t, 2.2 - 8.2 * t);
  }
  assert.ok(pos.x < -8, `Expected free passage to meeting area, got x=${pos.x}`);
  assert.ok(pos.z < -4, `Expected free passage north, got z=${pos.z}`);
});

test('resolveAvatarMovement slides cleanly along walls and perimeter without freezing or teleporting to center', () => {
  // Push diagonally into glass partition at z = -2.5, x = -12
  const res = resolveAvatarMovement(-12, -1.7, -11.4, -2.5);
  assert.equal(res.x, -11.4);
  assert.ok(res.z >= -1.91, `Expected push-out south of divider, got z=${res.z}`);

  // Even if starting slightly touching a table collider, moving right slides smoothly without deadlocking
  const escaped = resolveAvatarMovement(-13.65, -8.6, -13.0, -8.6);
  assert.equal(escaped.x, -13.0);
  assert.ok(escaped.z >= -8.36);

  // Push past outer east perimeter wall
  const clamped = resolveAvatarMovement(20.9, 5, 25, 6);
  assert.equal(clamped.x, 21.2);
  assert.equal(clamped.z, 6);
});

test('stepAvatarJump produces a small smooth hop and lands cleanly at y=0', () => {
  let state = stepAvatarJump(0, 0, true, 0.02);
  assert.equal(state.grounded, false);
  assert.ok(state.y > 0);

  let peakY = state.y;
  for (let i = 0; i < 60; i++) {
    state = stepAvatarJump(state.y, state.vy, false, 0.02);
    if (state.y > peakY) peakY = state.y;
  }
  assert.ok(peakY > 0.7 && peakY < 1.3, `Expected small hop peak around 1.07m, got ${peakY}`);
  assert.equal(state.y, 0);
  assert.equal(state.grounded, true);
});

test('shouldHearPeer routes waiting room globally and office rooms selectively', () => {
  const playerLobby = { role: 'player' as const, room: 'lobby' as const, voiceChannel: 'room' as const };
  const playerCrisis = { role: 'player' as const, room: 'crisis' as const, voiceChannel: 'room' as const };
  const adminGlobal = { role: 'admin' as const, room: 'lobby' as const, voiceChannel: 'global' as const };
  const coachCrisis = { role: 'facilitator' as const, room: 'crisis' as const, voiceChannel: 'room' as const };

  // In waiting room, all actors hear each other
  assert.equal(shouldHearPeer(playerLobby, playerCrisis, 'sala_espera'), true);
  assert.equal(shouldHearPeer(playerLobby, adminGlobal, 'sala_espera'), true);

  // In active simulation, room isolation works for players while global admin & same-room coach are heard
  assert.equal(shouldHearPeer(playerLobby, playerCrisis, 'en_vivo'), false);
  assert.equal(shouldHearPeer(playerLobby, adminGlobal, 'en_vivo'), true);
  assert.equal(shouldHearPeer(playerCrisis, coachCrisis, 'en_vivo'), true);
});

test('computePeerAudioMix enforces spatial proximity falloff and distance cutoff', () => {
  const self = {
    clientId: 'p1',
    role: 'player' as const,
    room: 'lobby' as const,
    x: 0,
    z: 0,
    voiceChannel: 'proximity' as const,
  };

  const closePeer = {
    clientId: 'p2',
    role: 'player' as const,
    room: 'lobby' as const,
    x: 1.5,
    z: 1.0,
    voiceChannel: 'proximity' as const,
  };
  const midPeer = {
    clientId: 'p3',
    role: 'player' as const,
    room: 'meeting' as const,
    x: 6.75,
    z: 0,
    voiceChannel: 'proximity' as const,
  };
  const farPeer = {
    clientId: 'p4',
    role: 'player' as const,
    room: 'crisis' as const,
    x: 14,
    z: -10,
    voiceChannel: 'proximity' as const,
  };

  const closeMix = computePeerAudioMix(self, closePeer, 'en_vivo');
  assert.equal(closeMix.canHear, true);
  assert.equal(closeMix.volume, 1);

  const midMix = computePeerAudioMix(self, midPeer, 'en_vivo');
  assert.equal(midMix.canHear, true);
  assert.equal(midMix.volume, 0.5);

  const farMix = computePeerAudioMix(self, farPeer, 'en_vivo');
  assert.equal(farMix.canHear, false);
  assert.equal(farMix.volume, 0);
  assert.equal(farMix.reason, 'proximity_out_of_range');
});

test('computePeerAudioMix lets Leader listen to all players or talk 1-on-1 privately', () => {
  const leader = {
    clientId: 'leader-1',
    role: 'player' as const,
    teamRole: 'Líder de Proyecto' as const,
    room: 'lobby' as const,
    x: 0,
    z: 0,
    voiceChannel: 'proximity' as const,
    listenMode: 'all' as const,
  };
  const farPlayerA = {
    clientId: 'pA',
    role: 'player' as const,
    teamRole: 'Coordinador Técnico' as const,
    room: 'crisis' as const,
    x: 14,
    z: -10,
    voiceChannel: 'proximity' as const,
  };
  const farPlayerB = {
    clientId: 'pB',
    role: 'player' as const,
    teamRole: 'Especialista UX' as const,
    room: 'meeting' as const,
    x: -12,
    z: -9,
    voiceChannel: 'proximity' as const,
  };

  // Leader monitoring all players across rooms
  const monitorMix = computePeerAudioMix(leader, farPlayerA, 'en_vivo');
  assert.equal(monitorMix.canHear, true);
  assert.equal(monitorMix.reason, 'leader_monitor');

  // Leader initiating private 1-on-1 direct communication with pA
  const leaderDirect = { ...leader, listenMode: 'default' as const, directTargetClientId: 'pA' };
  const targetHearsLeader = computePeerAudioMix(farPlayerA, leaderDirect, 'en_vivo');
  const bystanderBlocked = computePeerAudioMix(farPlayerB, leaderDirect, 'en_vivo');
  const leaderHearsTarget = computePeerAudioMix(leaderDirect, farPlayerA, 'en_vivo');

  assert.equal(targetHearsLeader.canHear, true);
  assert.equal(targetHearsLeader.reason, 'direct_private');
  assert.equal(leaderHearsTarget.canHear, true);
  assert.equal(leaderHearsTarget.reason, 'direct_private');
  assert.equal(bystanderBlocked.canHear, false);
  assert.equal(bystanderBlocked.reason, 'direct_blocked');
});

test('computePeerAudioMix lets Admin listen to all or only selected participants', () => {
  const pA = {
    clientId: 'pA',
    role: 'player' as const,
    room: 'crisis' as const,
    x: 12,
    z: -10,
    voiceChannel: 'proximity' as const,
  };
  const pB = {
    clientId: 'pB',
    role: 'player' as const,
    room: 'lounge' as const,
    x: -12,
    z: 10,
    voiceChannel: 'proximity' as const,
  };

  const adminAll = {
    clientId: 'adm-1',
    role: 'admin' as const,
    room: 'lobby' as const,
    voiceChannel: 'global' as const,
    listenMode: 'all' as const,
  };
  assert.equal(computePeerAudioMix(adminAll, pA, 'en_vivo').canHear, true);
  assert.equal(computePeerAudioMix(adminAll, pB, 'en_vivo').canHear, true);

  const adminSelected = {
    ...adminAll,
    listenMode: 'selected' as const,
    listenTargetClientIds: ['pA'],
  };
  const mixA = computePeerAudioMix(adminSelected, pA, 'en_vivo');
  const mixB = computePeerAudioMix(adminSelected, pB, 'en_vivo');
  assert.equal(mixA.canHear, true);
  assert.equal(mixA.reason, 'admin_selected');
  assert.equal(mixB.canHear, false);
  assert.equal(mixB.reason, 'admin_muted');
});
