import type {
  ConflictEvent,
  DelayMetrics,
  LeadershipEvaluation,
  PlayerProfile,
  RoomId,
  TaskItem,
} from './types';

export const ROOM_METADATA: Record<
  RoomId,
  { label: string; shortLabel: string; centerX: number; centerZ: number; description: string }
> = {
  lobby: {
    label: 'Recepción Central',
    shortLabel: 'Recepción',
    centerX: 0,
    centerZ: 0,
    description: 'Punto de encuentro, consentimiento y asignación inicial de roles.',
  },
  meeting: {
    label: 'Sala de Reuniones Norte',
    shortLabel: 'Reuniones',
    centerX: -12,
    centerZ: -10,
    description: 'Coordinación de equipo, voz en sala y seguimiento de acuerdos.',
  },
  crisis: {
    label: 'Sala de Crisis y Proyectos',
    shortLabel: 'Crisis',
    centerX: 12,
    centerZ: -10,
    description: 'Resolución de conflictos bajo presión y desbloqueo de entregas.',
  },
  lounge: {
    label: 'Café y Convivencia',
    shortLabel: 'Convivencia',
    centerX: -12,
    centerZ: 10,
    description: 'Pausas activas, celebraciones de hitos y dinámicas de integración.',
  },
  arena: {
    label: 'Arena Cooperativa',
    shortLabel: 'Minijuegos',
    centerX: 12,
    centerZ: 10,
    description: 'Desafíos sincronizados en equipo para medir cooperación y liderazgo.',
  },
};

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function inferRoomFromPosition(x: number, z: number): RoomId {
  if (Math.abs(x) < 6 && Math.abs(z) < 6) {
    return 'lobby';
  }
  if (x <= 0 && z <= 0) return 'meeting';
  if (x > 0 && z <= 0) return 'crisis';
  if (x <= 0 && z > 0) return 'lounge';
  return 'arena';
}

export function evaluatePlayerLeadership(
  player: PlayerProfile,
  tasks: TaskItem[],
  conflicts: ConflictEvent[],
  stressIndex: number
): LeadershipEvaluation {
  const playerTasks = tasks.filter((t) => t.assigneeId === player.id);
  const completedCount = Math.max(
    player.stats.tasksCompleted,
    playerTasks.filter((t) => t.status === 'completada').length
  );
  const totalAssigned = Math.max(1, player.stats.tasksAssigned, playerTasks.length);

  // 1. Logro de objetivos (0-100)
  const taskRatio = clamp((completedCount / totalAssigned) * 75 + Math.min(25, completedCount * 6), 0, 100);
  const goalAchievementScore = Math.round(taskRatio);

  // 2. Velocidad de respuesta en plazos cortos (0-100, lower avgResponseSeconds = higher score)
  const responseSpeedScore = Math.round(
    clamp(100 - Math.max(0, player.stats.avgResponseSeconds - 12) * 1.4, 25, 100)
  );

  // 3. Desempeño bajo estrés (weighted by current scenario stress)
  const stressFactor = stressIndex >= 60 ? 1.06 : 1.0;
  const stressResilienceScore = Math.round(
    clamp(player.stats.stressPerformanceScore * stressFactor, 0, 100)
  );

  // 4. Resolución de conflictos
  const resolvedByPlayer = conflicts.filter(
    (c) => c.status === 'resuelto' && c.resolvedByPlayerId === player.id
  ).length;
  const totalResolved = Math.max(player.stats.conflictsResolved, resolvedByPlayer);
  const conflictResolutionScore = Math.round(clamp(42 + totalResolved * 18, 0, 100));

  // 5. Cooperación, coordinación de roles y minijuegos (avoiding gaming-skill bias!)
  const rawCollab =
    35 +
    player.stats.rolesCoordinated * 8 +
    player.stats.minigameCoopAssists * 10 +
    Math.min(20, player.stats.messagesSent * 2) +
    Math.min(10, player.stats.convivenciaCount * 4);
  const collaborationScore = Math.round(clamp(rawCollab, 0, 100));

  // Weighted composite (explicitly reduces pure minigame bias to <= 12%)
  const overallLeadershipIndex = Math.round(
    goalAchievementScore * 0.28 +
      responseSpeedScore * 0.18 +
      stressResilienceScore * 0.22 +
      conflictResolutionScore * 0.20 +
      collaborationScore * 0.12
  );

  const tier: LeadershipEvaluation['tier'] =
    overallLeadershipIndex >= 78
      ? 'Líder Potencial Alto'
      : overallLeadershipIndex >= 62
        ? 'Líder Emergente'
        : 'Colaborador Sólido';

  const alignmentDelta =
    typeof player.coachRating === 'number'
      ? Math.round(overallLeadershipIndex - player.coachRating)
      : undefined;

  const biasAuditNote =
    player.stats.minigamePoints > 250 && player.stats.rolesCoordinated === 0
      ? 'Alerta de sesgo: puntaje alto en minijuego sin coordinación de equipo.'
      : 'Balance verificado: métricas ponderadas por colaboración y resolución real.';

  return {
    playerId: player.id,
    playerName: player.name,
    teamRole: player.teamRole,
    goalAchievementScore,
    responseSpeedScore,
    stressResilienceScore,
    conflictResolutionScore,
    collaborationScore,
    overallLeadershipIndex,
    tier,
    coachRating: player.coachRating,
    alignmentDelta,
    biasAuditNote,
  };
}

export function rankPotentialLeaders(
  players: PlayerProfile[],
  tasks: TaskItem[],
  conflicts: ConflictEvent[],
  stressIndex: number
): LeadershipEvaluation[] {
  return players
    .map((p) => evaluatePlayerLeadership(p, tasks, conflicts, stressIndex))
    .sort((a, b) => b.overallLeadershipIndex - a.overallLeadershipIndex);
}

export function computeDelayMetrics(
  tasks: TaskItem[],
  conflicts: ConflictEvent[]
): DelayMetrics {
  const activeConflicts = conflicts.filter((c) => c.status !== 'resuelto');
  const resolvedConflicts = conflicts.filter((c) => c.status === 'resuelto');
  const blockedTasksCount = tasks.filter((t) => t.status === 'bloqueada').length;

  const totalDelayMinutes = activeConflicts.reduce(
    (sum, c) => sum + c.delayMinutesAccrued,
    0
  );

  const preventedDelayMinutes = resolvedConflicts.reduce((sum, c) => {
    const basePotential = c.complexity === 'alta' ? 45 : c.complexity === 'media' ? 25 : 15;
    return sum + Math.max(5, basePotential - Math.floor(c.delayMinutesAccrued / 2));
  }, 0);

  const riskLevel: DelayMetrics['riskLevel'] =
    blockedTasksCount >= 2 || totalDelayMinutes >= 40
      ? 'critico'
      : activeConflicts.length > 0 || blockedTasksCount > 0
        ? 'precaucion'
        : 'nominal';

  const alertMessage =
    riskLevel === 'critico'
      ? `Riesgo alto de retraso: ${blockedTasksCount} tareas bloqueadas y ${totalDelayMinutes} min acumulados.`
      : riskLevel === 'precaucion'
        ? `Atención requerida: ${activeConflicts.length} conflicto(s) activo(s) afectando el flujo.`
        : 'Proyecto sin bloqueos activos. Flujo de entrega en tiempo.';

  return {
    activeBlockers: activeConflicts.length,
    blockedTasksCount,
    totalDelayMinutes,
    preventedDelayMinutes,
    riskLevel,
    alertMessage,
  };
}

export function calculateConflictResolutionImpact(
  conflict: ConflictEvent,
  optionId: string
): { resolved: boolean; delayDelta: number; stressDelta: number; summary: string } {
  const option = conflict.resolutionOptions.find((o) => o.id === optionId);
  if (!option) {
    return {
      resolved: false,
      delayDelta: 5,
      stressDelta: 4,
      summary: 'Opción no válida; el bloqueo persiste.',
    };
  }

  if (option.style === 'evasiva') {
    return {
      resolved: false,
      delayDelta: 10,
      stressDelta: 8,
      summary: 'La postura evasiva pospuso el acuerdo y aumentó el retraso.',
    };
  }

  const stressDelta = option.style === 'colaborativa' ? -12 : -5;
  const delayDelta = option.style === 'colaborativa' ? 0 : 3;
  return {
    resolved: true,
    delayDelta,
    stressDelta,
    summary:
      option.style === 'colaborativa'
        ? 'Acuerdo colaborativo logrado: tarea desbloqueada y cohesión fortalecida.'
        : 'Decisión directiva ejecutada: tarea desbloqueada con fricción moderada.',
  };
}
