import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateConflictResolutionImpact,
  computeDelayMetrics,
  evaluatePlayerLeadership,
  inferRoomFromPosition,
  rankPotentialLeaders,
} from './leadershipEngine';
import type { ConflictEvent, PlayerProfile, TaskItem } from './types';

function makePlayer(overrides: Partial<PlayerProfile> = {}): PlayerProfile {
  return {
    id: 'p1',
    name: 'Sofía Mendoza',
    companyId: 'c1',
    teamId: 't1',
    teamRole: 'Líder de Proyecto',
    avatar: {
      skinColor: '#f1c27d',
      shirtColor: '#2563eb',
      pantsColor: '#1e293b',
      hairColor: '#292524',
      accessory: 'glasses',
    },
    room: 'lobby',
    x: 0,
    z: 0,
    yaw: 0,
    online: true,
    voiceActive: false,
    consentAccepted: true,
    stats: {
      tasksCompleted: 3,
      tasksAssigned: 3,
      rolesCoordinated: 3,
      conflictsResolved: 2,
      avgResponseSeconds: 14,
      stressPerformanceScore: 86,
      minigamePoints: 140,
      minigameCoopAssists: 3,
      messagesSent: 8,
      convivenciaCount: 2,
    },
    coachRating: 85,
    ...overrides,
  };
}

test('inferRoomFromPosition maps coordinates to the five office zones', () => {
  assert.equal(inferRoomFromPosition(0, 0), 'lobby');
  assert.equal(inferRoomFromPosition(-12, -10), 'meeting');
  assert.equal(inferRoomFromPosition(12, -10), 'crisis');
  assert.equal(inferRoomFromPosition(-12, 10), 'lounge');
  assert.equal(inferRoomFromPosition(12, 10), 'arena');
});

test('rankPotentialLeaders orders candidates by weighted leadership index and flags bias', () => {
  const leader = makePlayer({ id: 'p1', name: 'Sofía' });
  const gamerOnly = makePlayer({
    id: 'p2',
    name: 'Diego',
    stats: {
      tasksCompleted: 1,
      tasksAssigned: 3,
      rolesCoordinated: 0,
      conflictsResolved: 0,
      avgResponseSeconds: 38,
      stressPerformanceScore: 55,
      minigamePoints: 320,
      minigameCoopAssists: 0,
      messagesSent: 1,
      convivenciaCount: 0,
    },
  });

  const ranked = rankPotentialLeaders([gamerOnly, leader], [], [], 65);
  assert.equal(ranked[0].playerId, 'p1');
  assert.equal(ranked[0].tier, 'Líder Potencial Alto');
  assert.ok(ranked[1].biasAuditNote.includes('Alerta de sesgo'));
});

test('computeDelayMetrics detects critical blocker state and prevented delays', () => {
  const tasks: TaskItem[] = [
    {
      id: 't1',
      sessionId: 's1',
      title: 'Entrega QA',
      description: 'Validar módulo',
      assigneeId: 'p1',
      assignedRole: 'Analista de Entregas',
      status: 'bloqueada',
      priority: 'urgente',
      dueMinutes: 10,
      blockedByConflictId: 'cf1',
      createdAt: '2026-12-15T10:00:00Z',
    },
    {
      id: 't2',
      sessionId: 's1',
      title: 'Cierre API',
      description: 'Integrar endpoints',
      assigneeId: 'p2',
      assignedRole: 'Coordinador Técnico',
      status: 'bloqueada',
      priority: 'alta',
      dueMinutes: 15,
      blockedByConflictId: 'cf1',
      createdAt: '2026-12-15T10:00:00Z',
    },
  ];
  const conflicts: ConflictEvent[] = [
    {
      id: 'cf1',
      sessionId: 's1',
      title: 'Desacuerdo de alcance',
      description: 'Equipo dividido',
      complexity: 'alta',
      status: 'activo',
      affectedTaskId: 't1',
      involvedPlayerIds: ['p1', 'p2'],
      delayMinutesAccrued: 25,
      resolutionOptions: [],
      createdAt: '2026-12-15T10:01:00Z',
    },
    {
      id: 'cf2',
      sessionId: 's1',
      title: 'Prioridad resuelta',
      description: 'Acuerdo cerrado',
      complexity: 'media',
      status: 'resuelto',
      involvedPlayerIds: ['p1'],
      delayMinutesAccrued: 10,
      resolutionOptions: [],
      resolvedByPlayerId: 'p1',
      createdAt: '2026-12-15T09:40:00Z',
      resolvedAt: '2026-12-15T09:50:00Z',
    },
  ];

  const metrics = computeDelayMetrics(tasks, conflicts);
  assert.equal(metrics.activeBlockers, 1);
  assert.equal(metrics.blockedTasksCount, 2);
  assert.equal(metrics.totalDelayMinutes, 25);
  assert.equal(metrics.preventedDelayMinutes, 20);
  assert.equal(metrics.riskLevel, 'critico');
});

test('calculateConflictResolutionImpact distinguishes collaborative vs evasive resolution', () => {
  const conflict: ConflictEvent = {
    id: 'cf1',
    sessionId: 's1',
    title: 'Bloqueo de recursos',
    description: 'Falta de acuerdo',
    complexity: 'media',
    status: 'activo',
    involvedPlayerIds: ['p1'],
    delayMinutesAccrued: 12,
    resolutionOptions: [
      { id: 'opt-col', label: 'Mediación conjunta', style: 'colaborativa', effectiveness: 95 },
      { id: 'opt-eva', label: 'Postergar decisión', style: 'evasiva', effectiveness: 20 },
    ],
    createdAt: '2026-12-15T10:00:00Z',
  };

  const col = calculateConflictResolutionImpact(conflict, 'opt-col');
  assert.equal(col.resolved, true);
  assert.ok(col.stressDelta < 0);

  const eva = calculateConflictResolutionImpact(conflict, 'opt-eva');
  assert.equal(eva.resolved, false);
  assert.ok(eva.delayDelta > 0);
});

test('evaluatePlayerLeadership calculates coach alignment delta', () => {
  const player = makePlayer({ coachRating: 80 });
  const evalResult = evaluatePlayerLeadership(player, [], [], 60);
  assert.equal(typeof evalResult.alignmentDelta, 'number');
});
