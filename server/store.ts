import fs from 'node:fs';
import path from 'node:path';
import type {
  AvatarConfig,
  CalendarActivity,
  ChatMessage,
  CoachFeedback,
  Company,
  ComplexityLevel,
  ConflictEvent,
  ConvivenciaEvent,
  PlayerProfile,
  RoomId,
  Scenario,
  Team,
  TeamRole,
  TaskItem,
  UserRole,
  WorkspaceSnapshot,
} from '../src/shared/types.ts';
import {
  calculateConflictResolutionImpact,
  inferRoomFromPosition,
  ROOM_METADATA,
} from '../src/shared/leadershipEngine.ts';
import { generateRoomCode, normalizeRoomCode } from '../src/shared/roomRules.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_PATH = path.join(DATA_DIR, 'impulsa-db.json');

function createSeedSnapshot(): WorkspaceSnapshot {
  const now = new Date().toISOString();

  const companies: Company[] = [
    {
      id: 'comp-norte',
      name: 'NorteLogística S.A.',
      industry: 'Logística y Cadena de Suministro',
      maxConcurrentPlayers: 24,
      createdAt: now,
    },
    {
      id: 'comp-vertice',
      name: 'Vértice Retail',
      industry: 'Comercio Omnicanal',
      maxConcurrentPlayers: 16,
      createdAt: now,
    },
  ];

  const teams: Team[] = [
    {
      id: 'team-alfa',
      companyId: 'comp-norte',
      name: 'Escuadrón Operaciones Alfa',
      department: 'Operaciones y Despacho',
    },
    {
      id: 'team-beta',
      companyId: 'comp-vertice',
      name: 'Célula Producto Digital',
      department: 'Experiencia de Cliente',
    },
  ];

  const scenarios: Scenario[] = [
    {
      id: 'scen-crisis-entrega',
      title: 'Crisis de Entrega con Cliente Clave',
      description:
        'Un pedido estratégico presenta retrasos críticos. El equipo debe reasignar roles, destrabar conflictos inter-área y cumplir el cierre en plazo corto.',
      complexity: 'alta',
      durationMinutes: 25,
      stressLevel: 68,
      objectives: [
        'Alinear prioridades entre Operaciones y Tecnología en menos de 10 minutos',
        'Resolver el bloqueo de inventario sin escalar el conflicto',
        'Completar 3 entregables críticos antes del cierre del temporizador',
      ],
      conflictTemplates: [
        {
          title: 'Disputa por prioridad de despacho',
          description:
            'Operaciones exige liberar el lote A de inmediato, pero Calidad detectó observaciones pendientes.',
          complexity: 'alta',
          delayImpactMinutes: 18,
        },
        {
          title: 'Sobrecarga en soporte técnico',
          description:
            'Dos frentes solicitan al mismo especialista al mismo tiempo generando cuello de botella.',
          complexity: 'media',
          delayImpactMinutes: 12,
        },
      ],
    },
    {
      id: 'scen-lanzamiento',
      title: 'Lanzamiento Acelerado de Campaña',
      description:
        'Coordinación multidisciplinaria con tiempos ajustados para lanzar un nuevo portal sin fricciones entre diseño y desarrollo.',
      complexity: 'media',
      durationMinutes: 20,
      stressLevel: 52,
      objectives: [
        'Definir responsables claros por cada frente de trabajo',
        'Superar la ronda cooperativa de sincronización de entregas',
        'Celebrar hitos en sala de convivencia manteniendo cohesión',
      ],
      conflictTemplates: [
        {
          title: 'Cambio de alcance de último minuto',
          description:
            'Comercial solicita ajustar el flujo principal a mitad de la simulación.',
          complexity: 'media',
          delayImpactMinutes: 14,
        },
      ],
    },
    {
      id: 'scen-onboarding',
      title: 'Integración de Equipo Híbrido',
      description:
        'Escenario inicial de baja complejidad para practicar comunicación en sala, delegación básica y pausas activas.',
      complexity: 'baja',
      durationMinutes: 15,
      stressLevel: 30,
      objectives: [
        'Asignar roles iniciales en la Recepción Central',
        'Coordinar tareas en la Sala de Reuniones Norte',
      ],
      conflictTemplates: [
        {
          title: 'Malentendido en horario de entrega',
          description: 'Dos integrantes interpretaron distinta zona horaria para la reunión.',
          complexity: 'baja',
          delayImpactMinutes: 8,
        },
      ],
    },
  ];

  const players: PlayerProfile[] = [
    {
      id: 'pl-sofia',
      name: 'Sofía Mendoza',
      companyId: 'comp-norte',
      teamId: 'team-alfa',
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
      z: 2.2,
      yaw: 0,
      online: true,
      voiceActive: false,
      consentAccepted: true,
      stats: {
        tasksCompleted: 3,
        tasksAssigned: 4,
        rolesCoordinated: 3,
        conflictsResolved: 2,
        avgResponseSeconds: 14,
        stressPerformanceScore: 86,
        minigamePoints: 140,
        minigameCoopAssists: 3,
        messagesSent: 7,
        convivenciaCount: 2,
      },
      coachRating: 85,
    },
    {
      id: 'pl-mateo',
      name: 'Mateo Herrera',
      companyId: 'comp-norte',
      teamId: 'team-alfa',
      teamRole: 'Coordinador Técnico',
      avatar: {
        skinColor: '#e0ac69',
        shirtColor: '#0f766e',
        pantsColor: '#334155',
        hairColor: '#0f172a',
        accessory: 'headphones',
      },
      room: 'crisis',
      x: 11.5,
      z: -9.5,
      yaw: -0.6,
      online: true,
      voiceActive: true,
      consentAccepted: true,
      stats: {
        tasksCompleted: 2,
        tasksAssigned: 3,
        rolesCoordinated: 2,
        conflictsResolved: 1,
        avgResponseSeconds: 19,
        stressPerformanceScore: 76,
        minigamePoints: 120,
        minigameCoopAssists: 2,
        messagesSent: 5,
        convivenciaCount: 1,
      },
      coachRating: 76,
    },
    {
      id: 'pl-valeria',
      name: 'Valeria Ríos',
      companyId: 'comp-norte',
      teamId: 'team-alfa',
      teamRole: 'Mediador de Conflictos',
      avatar: {
        skinColor: '#ffdbac',
        shirtColor: '#b45309',
        pantsColor: '#1e293b',
        hairColor: '#7c2d12',
        accessory: 'visor',
      },
      room: 'meeting',
      x: -11.5,
      z: -9.5,
      yaw: 0.7,
      online: true,
      voiceActive: false,
      consentAccepted: true,
      stats: {
        tasksCompleted: 2,
        tasksAssigned: 3,
        rolesCoordinated: 2,
        conflictsResolved: 2,
        avgResponseSeconds: 17,
        stressPerformanceScore: 81,
        minigamePoints: 110,
        minigameCoopAssists: 3,
        messagesSent: 6,
        convivenciaCount: 2,
      },
      coachRating: 82,
    },
    {
      id: 'pl-diego',
      name: 'Diego Paredes',
      companyId: 'comp-norte',
      teamId: 'team-alfa',
      teamRole: 'Analista de Entregas',
      avatar: {
        skinColor: '#c68642',
        shirtColor: '#4338ca',
        pantsColor: '#0f172a',
        hairColor: '#1c1917',
        accessory: 'cap',
      },
      room: 'arena',
      x: 12.2,
      z: 9.8,
      yaw: 2.3,
      online: true,
      voiceActive: false,
      consentAccepted: true,
      stats: {
        tasksCompleted: 1,
        tasksAssigned: 3,
        rolesCoordinated: 1,
        conflictsResolved: 0,
        avgResponseSeconds: 28,
        stressPerformanceScore: 61,
        minigamePoints: 185,
        minigameCoopAssists: 1,
        messagesSent: 3,
        convivenciaCount: 1,
      },
      coachRating: 60,
    },
  ];

  const tasks: TaskItem[] = [
    {
      id: 'task-1',
      sessionId: 'sess-1',
      title: 'Validar manifiesto de ruta urgente',
      description: 'Confirmar ventanas de entrega con el centro de distribución norte.',
      assigneeId: 'pl-sofia',
      assignedRole: 'Líder de Proyecto',
      status: 'completada',
      priority: 'alta',
      dueMinutes: 8,
      createdAt: now,
      completedAt: now,
    },
    {
      id: 'task-2',
      sessionId: 'sess-1',
      title: 'Liberar lote A tras inspección de calidad',
      description: 'Desbloquear el despacho detenido por discrepancia entre Calidad y Operaciones.',
      assigneeId: 'pl-mateo',
      assignedRole: 'Coordinador Técnico',
      status: 'bloqueada',
      priority: 'urgente',
      dueMinutes: 6,
      blockedByConflictId: 'conf-1',
      createdAt: now,
    },
    {
      id: 'task-3',
      sessionId: 'sess-1',
      title: 'Acordar protocolo de comunicación con cliente',
      description: 'Definir vocero y tiempos de actualización en Sala de Reuniones.',
      assigneeId: 'pl-valeria',
      assignedRole: 'Mediador de Conflictos',
      status: 'en_progreso',
      priority: 'alta',
      dueMinutes: 12,
      createdAt: now,
    },
    {
      id: 'task-4',
      sessionId: 'sess-1',
      title: 'Sincronizar tablero de métricas de entrega',
      description: 'Actualizar indicadores de cumplimiento antes de finalizar el bloque.',
      assigneeId: 'pl-diego',
      assignedRole: 'Analista de Entregas',
      status: 'pendiente',
      priority: 'normal',
      dueMinutes: 15,
      createdAt: now,
    },
  ];

  const conflicts: ConflictEvent[] = [
    {
      id: 'conf-1',
      sessionId: 'sess-1',
      title: 'Disputa por prioridad de despacho en Lote A',
      description:
        'Operaciones presiona para enviar sin re-etiquetado, pero Calidad bloqueó la salida por riesgo de devolución.',
      complexity: 'alta',
      status: 'activo',
      affectedTaskId: 'task-2',
      involvedPlayerIds: ['pl-mateo', 'pl-valeria', 'pl-sofia'],
      delayMinutesAccrued: 18,
      resolutionOptions: [
        {
          id: 'opt-1',
          label: 'Reasignar 2 apoyos para re-etiquetado rápido y mantener calidad',
          style: 'colaborativa',
          effectiveness: 95,
        },
        {
          id: 'opt-2',
          label: 'Ordenar salida inmediata bajo responsabilidad unilateral',
          style: 'directiva',
          effectiveness: 68,
        },
        {
          id: 'opt-3',
          label: 'Posponer decisión hasta la siguiente reunión',
          style: 'evasiva',
          effectiveness: 20,
        },
      ],
      createdAt: now,
    },
    {
      id: 'conf-0',
      sessionId: 'sess-1',
      title: 'Desalineación inicial de roles en recepción',
      description: 'Dos analistas asumieron la misma tarea de monitoreo duplicando esfuerzo.',
      complexity: 'baja',
      status: 'resuelto',
      involvedPlayerIds: ['pl-sofia', 'pl-valeria'],
      delayMinutesAccrued: 6,
      resolutionOptions: [
        {
          id: 'opt-prev-1',
          label: 'Dividir frentes y documentar responsables en tablero',
          style: 'colaborativa',
          effectiveness: 92,
        },
      ],
      resolvedByPlayerId: 'pl-sofia',
      resolutionNotes: 'Roles divididos en tablero en menos de 3 minutos.',
      createdAt: now,
      resolvedAt: now,
    },
  ];

  const messages: ChatMessage[] = [
    {
      id: 'msg-1',
      sessionId: 'sess-1',
      room: 'lobby',
      senderId: 'coach-1',
      senderName: 'Coach Lucía Vega (Impulsa)',
      senderRole: 'facilitator',
      text: 'Bienvenidos a la simulación. Recuerden coordinar roles en recepción antes de entrar a Sala de Crisis.',
      kind: 'intervention',
      createdAt: now,
    },
    {
      id: 'msg-2',
      sessionId: 'sess-1',
      room: 'crisis',
      senderId: 'pl-mateo',
      senderName: 'Mateo Herrera',
      senderRole: 'player',
      text: 'El lote A quedó detenido en revisión. Necesitamos mediación rápida para no retrasar el despacho.',
      kind: 'chat',
      createdAt: now,
    },
    {
      id: 'msg-3',
      sessionId: 'sess-1',
      room: 'meeting',
      senderId: 'pl-valeria',
      senderName: 'Valeria Ríos',
      senderRole: 'player',
      text: 'Estoy preparando el protocolo de acuerdo. Si Sofía reasigna un apoyo, destrabamos calidad en 4 minutos.',
      kind: 'chat',
      createdAt: now,
    },
  ];

  const calendar: CalendarActivity[] = [
    {
      id: 'cal-1',
      sessionId: 'sess-1',
      title: 'Simulación: Crisis de Entrega con Cliente Clave',
      type: 'simulacion',
      scheduledFor: '2026-12-15T16:30',
      responsibleId: 'pl-sofia',
      responsibleName: 'Sofía Mendoza',
      reminderMinutesBefore: 10,
      status: 'en_curso',
      participantsCount: 4,
    },
    {
      id: 'cal-2',
      sessionId: 'sess-1',
      title: 'Minijuego Cooperativo: Puente de Decisiones',
      type: 'minijuego',
      scheduledFor: '2026-12-15T17:00',
      responsibleId: 'pl-diego',
      responsibleName: 'Diego Paredes',
      reminderMinutesBefore: 5,
      status: 'pendiente',
      participantsCount: 4,
    },
    {
      id: 'cal-3',
      sessionId: 'sess-1',
      title: 'Pausa Activa y Reconocimiento de Hitos',
      type: 'convivencia',
      scheduledFor: '2026-12-15T17:20',
      responsibleId: 'pl-valeria',
      responsibleName: 'Valeria Ríos',
      reminderMinutesBefore: 5,
      status: 'pendiente',
      participantsCount: 4,
    },
  ];

  const feedback: CoachFeedback[] = [
    {
      id: 'fb-1',
      sessionId: 'sess-1',
      playerId: 'pl-sofia',
      playerName: 'Sofía Mendoza',
      coachName: 'Lucía Vega',
      note: 'Comunicación serena bajo presión; delegó roles técnicos rápidamente al detectar duplicidad.',
      competency: 'liderazgo',
      rating: 85,
      createdAt: now,
    },
    {
      id: 'fb-2',
      sessionId: 'sess-1',
      playerId: 'pl-valeria',
      playerName: 'Valeria Ríos',
      coachName: 'Lucía Vega',
      note: 'Excelente escucha activa en Sala de Reuniones para proponer salida colaborativa.',
      competency: 'resolucion_conflictos',
      rating: 82,
      createdAt: now,
    },
  ];

  const convivencia: ConvivenciaEvent[] = [
    {
      id: 'conv-1',
      sessionId: 'sess-1',
      title: 'Café de bienvenida e integración del equipo Alfa',
      category: 'rompehielos',
      initiatorName: 'Sofía Mendoza',
      participantsCount: 4,
      createdAt: now,
    },
  ];

  return {
    companies,
    teams,
    scenarios,
    activeSession: {
      id: 'sess-1',
      roomCode: 'IMP-101',
      roomName: 'Sala Principal',
      companyId: 'comp-norte',
      teamId: 'team-alfa',
      scenarioId: 'scen-crisis-entrega',
      status: 'sala_espera',
      startedAt: now,
      remainingSeconds: 1500,
      stressIndex: 64,
      objectivesCompleted: 1,
      totalObjectives: 3,
      delayRiskMinutes: 18,
    },
    players,
    tasks,
    conflicts,
    messages,
    calendar,
    feedback,
    convivencia,
    minigame: {
      round: 1,
      active: true,
      timeLeftSeconds: 60,
      targetSum: 15,
      nodes: [
        { id: 'n1', label: 'Nodo Logística', value: 4 },
        { id: 'n2', label: 'Nodo Calidad', value: 6 },
        { id: 'n3', label: 'Nodo Cliente', value: 5 },
        { id: 'n4', label: 'Nodo Desvío', value: 3 },
      ],
      teamScore: 140,
      roundsWon: 1,
      lastOutcome: 'Ronda inicial lista: coordinen exactamente 15 puntos entre los integrantes.',
    },
  };
}

export class ImpulsaStore {
  private state: WorkspaceSnapshot;
  private persistTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    this.state = this.load();
  }

  private load(): WorkspaceSnapshot {
    try {
      if (fs.existsSync(DB_PATH)) {
        const raw = fs.readFileSync(DB_PATH, 'utf-8');
        const parsed = JSON.parse(raw) as WorkspaceSnapshot;
        if (parsed && parsed.activeSession && Array.isArray(parsed.players)) {
          if (!parsed.activeSession.roomCode) {
            parsed.activeSession.roomCode = 'IMP-101';
          }
          if (!parsed.activeSession.roomName) {
            parsed.activeSession.roomName = 'Sala Principal';
          }
          return parsed;
        }
      }
    } catch {
      // Fallback to clean seed if corrupted
    }
    const seed = createSeedSnapshot();
    this.writeSync(seed);
    return seed;
  }

  private writeSync(data: WorkspaceSnapshot): void {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2), 'utf-8');
  }

  private schedulePersist(): void {
    if (this.persistTimer) return;
    this.persistTimer = setTimeout(() => {
      this.persistTimer = null;
      this.writeSync(this.state);
    }, 300);
  }

  getSnapshot(): WorkspaceSnapshot {
    return this.state;
  }

  tickSession(): { changed: boolean } {
    let changed = false;
    if (this.state.activeSession.status === 'en_vivo' && this.state.activeSession.remainingSeconds > 0) {
      this.state.activeSession.remainingSeconds -= 1;
      changed = true;
      if (this.state.activeSession.remainingSeconds === 0) {
        this.state.activeSession.status = 'finalizada';
        this.schedulePersist();
      }
    }
    if (this.state.minigame.active && this.state.minigame.timeLeftSeconds > 0) {
      this.state.minigame.timeLeftSeconds -= 1;
      changed = true;
      if (this.state.minigame.timeLeftSeconds === 0) {
        this.state.minigame.active = false;
        this.state.minigame.lastOutcome = 'Tiempo de ronda agotado. Pueden iniciar una nueva ronda cooperativa.';
        this.schedulePersist();
      }
    }
    return { changed };
  }

  movePlayer(playerId: string, x: number, z: number, yaw: number, y = 0): PlayerProfile | null {
    const player = this.state.players.find((p) => p.id === playerId);
    if (!player) return null;
    player.x = Math.max(-21.2, Math.min(21.2, x));
    player.y = Math.max(0, Math.min(2.5, y));
    player.z = Math.max(-18.2, Math.min(18.2, z));
    player.yaw = yaw;
    player.room = inferRoomFromPosition(player.x, player.z);
    this.schedulePersist();
    return player;
  }

  teleportPlayer(playerId: string, room: RoomId): PlayerProfile | null {
    const player = this.state.players.find((p) => p.id === playerId);
    if (!player) return null;
    const meta = ROOM_METADATA[room];
    if (!meta) return null;
    const offset = (this.state.players.indexOf(player) % 4) - 1.5;
    player.x = meta.centerX + offset * 1.1;
    player.z = meta.centerZ + 1.4;
    player.room = room;
    player.teleportSeq = (player.teleportSeq ?? 0) + 1;
    this.schedulePersist();
    return player;
  }

  createCustomPlayer(name: string, teamRole: TeamRole): PlayerProfile {
    const palette = ['#2563eb', '#0f766e', '#7c3aed', '#db2777', '#ea580c', '#0284c7'];
    const idx = this.state.players.length;
    const offset = ((idx % 5) - 2) * 1.2;
    const player: PlayerProfile = {
      id: `pl-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      name: name.trim(),
      companyId: this.state.activeSession.companyId,
      teamId: this.state.activeSession.teamId,
      teamRole,
      avatar: {
        skinColor: '#f1c27d',
        shirtColor: palette[idx % palette.length],
        pantsColor: '#1e293b',
        hairColor: '#292524',
        accessory: 'none',
      },
      room: 'lobby',
      x: offset,
      z: 2.5,
      yaw: 0,
      online: true,
      voiceActive: false,
      consentAccepted: true,
      teleportSeq: 1,
      stats: {
        tasksCompleted: 0,
        tasksAssigned: 0,
        rolesCoordinated: 0,
        conflictsResolved: 0,
        avgResponseSeconds: 18,
        stressPerformanceScore: 75,
        minigamePoints: 0,
        minigameCoopAssists: 0,
        messagesSent: 0,
        convivenciaCount: 0,
      },
    };
    this.state.players.push(player);
    this.writeSync(this.state);
    return player;
  }

  setPlayerOnline(playerId: string, online: boolean): void {
    const player = this.state.players.find((p) => p.id === playerId);
    if (player) {
      player.online = online;
      this.schedulePersist();
    }
  }

  toggleVoice(playerId: string, voiceActive: boolean): PlayerProfile | null {
    const player = this.state.players.find((p) => p.id === playerId);
    if (!player) return null;
    player.voiceActive = voiceActive;
    this.schedulePersist();
    return player;
  }

  acceptConsent(playerId: string): PlayerProfile | null {
    const player = this.state.players.find((p) => p.id === playerId);
    if (!player) return null;
    player.consentAccepted = true;
    this.writeSync(this.state);
    return player;
  }

  updateAvatar(
    playerId: string,
    avatar: Partial<AvatarConfig>,
    teamRole?: TeamRole
  ): PlayerProfile | null {
    const player = this.state.players.find((p) => p.id === playerId);
    if (!player) return null;
    player.avatar = { ...player.avatar, ...avatar };
    if (teamRole && teamRole !== player.teamRole) {
      player.teamRole = teamRole;
      player.stats.rolesCoordinated += 1;
    }
    this.writeSync(this.state);
    return player;
  }

  assignPlayerRole(playerId: string, teamRole: TeamRole): PlayerProfile | null {
    const player = this.state.players.find((p) => p.id === playerId);
    if (!player) return null;
    if (player.teamRole !== teamRole) {
      player.teamRole = teamRole;
      player.stats.rolesCoordinated += 1;
    }
    this.writeSync(this.state);
    return player;
  }

  createCompany(name: string, industry: string, maxConcurrentPlayers: number): Company {
    const company: Company = {
      id: `comp-${Date.now()}`,
      name: name.trim(),
      industry: industry.trim(),
      maxConcurrentPlayers: Math.max(4, Math.min(100, maxConcurrentPlayers || 16)),
      createdAt: new Date().toISOString(),
    };
    this.state.companies.push(company);
    this.writeSync(this.state);
    return company;
  }

  createTeam(companyId: string, name: string, department: string): Team {
    const team: Team = {
      id: `team-${Date.now()}`,
      companyId,
      name: name.trim(),
      department: department.trim(),
    };
    this.state.teams.push(team);
    this.writeSync(this.state);
    return team;
  }

  createScenario(input: {
    title: string;
    description: string;
    complexity: ComplexityLevel;
    durationMinutes: number;
    stressLevel: number;
    objectives: string[];
  }): Scenario {
    const scenario: Scenario = {
      id: `scen-${Date.now()}`,
      title: input.title.trim(),
      description: input.description.trim(),
      complexity: input.complexity,
      durationMinutes: Math.max(5, Math.min(90, input.durationMinutes)),
      stressLevel: Math.max(10, Math.min(100, input.stressLevel)),
      objectives: input.objectives.filter((o) => o.trim().length > 0),
      conflictTemplates: [
        {
          title: `Conflicto de coordinación: ${input.title.trim()}`,
          description: 'Tensión operativa generada por plazos ajustados entre áreas.',
          complexity: input.complexity === 'critica' ? 'alta' : input.complexity,
          delayImpactMinutes: input.complexity === 'alta' || input.complexity === 'critica' ? 20 : 10,
        },
      ],
    };
    this.state.scenarios.push(scenario);
    this.writeSync(this.state);
    return scenario;
  }

  createLobbyRoom(input: {
    roomName?: string;
    companyId?: string;
    teamId?: string;
    scenarioId?: string;
    customCode?: string;
  }): WorkspaceSnapshot['activeSession'] {
    const companyId = input.companyId || this.state.activeSession.companyId;
    const teamId = input.teamId || this.state.activeSession.teamId;
    const scenario =
      this.state.scenarios.find((s) => s.id === (input.scenarioId || this.state.activeSession.scenarioId)) ??
      this.state.scenarios[0];
    const roomCode = normalizeRoomCode(input.customCode) || generateRoomCode();
    const roomName = input.roomName?.trim() || 'Sala de Simulación';

    this.state.activeSession = {
      id: `sess-${Date.now()}`,
      roomCode,
      roomName,
      companyId,
      teamId,
      scenarioId: scenario.id,
      status: 'sala_espera',
      startedAt: new Date().toISOString(),
      remainingSeconds: scenario.durationMinutes * 60,
      stressIndex: scenario.stressLevel,
      objectivesCompleted: 0,
      totalObjectives: Math.max(1, scenario.objectives.length),
      delayRiskMinutes: 0,
    };
    this.state.messages.push({
      id: `msg-${Date.now()}`,
      sessionId: this.state.activeSession.id,
      room: 'lobby',
      senderId: 'system',
      senderName: 'Administrador Impulsa',
      senderRole: 'admin',
      text: `Sala "${roomName}" (${roomCode}) abierta para "${scenario.title}". El Administrador asignará los roles antes de iniciar.`,
      kind: 'system',
      createdAt: new Date().toISOString(),
    });
    this.writeSync(this.state);
    return this.state.activeSession;
  }

  startSession(companyId: string, teamId: string, scenarioId: string, toWaitingRoom = false): WorkspaceSnapshot['activeSession'] {
    const scenario = this.state.scenarios.find((s) => s.id === scenarioId) ?? this.state.scenarios[0];
    this.state.activeSession = {
      id: `sess-${Date.now()}`,
      roomCode: this.state.activeSession.roomCode || generateRoomCode(),
      roomName: this.state.activeSession.roomName || 'Sala Principal',
      companyId,
      teamId,
      scenarioId: scenario.id,
      status: toWaitingRoom ? 'sala_espera' : 'en_vivo',
      startedAt: new Date().toISOString(),
      remainingSeconds: scenario.durationMinutes * 60,
      stressIndex: scenario.stressLevel,
      objectivesCompleted: 0,
      totalObjectives: Math.max(1, scenario.objectives.length),
      delayRiskMinutes: 0,
    };
    this.state.messages.push({
      id: `msg-${Date.now()}`,
      sessionId: this.state.activeSession.id,
      room: 'global',
      senderId: 'system',
      senderName: 'Sistema Impulsa',
      senderRole: 'admin',
      text: toWaitingRoom
        ? `Sala de espera abierta para "${scenario.title}" (${this.state.activeSession.roomCode}).`
        : `Nueva sesión iniciada: "${scenario.title}" (Complejidad ${scenario.complexity}).`,
      kind: 'system',
      createdAt: new Date().toISOString(),
    });
    this.writeSync(this.state);
    return this.state.activeSession;
  }

  beginFromWaitingRoom(scenarioId?: string): WorkspaceSnapshot['activeSession'] {
    const scenId = scenarioId || this.state.activeSession.scenarioId;
    const scenario = this.state.scenarios.find((s) => s.id === scenId) ?? this.state.scenarios[0];
    this.state.activeSession.scenarioId = scenario.id;
    this.state.activeSession.status = 'en_vivo';
    this.state.activeSession.startedAt = new Date().toISOString();
    this.state.activeSession.remainingSeconds = scenario.durationMinutes * 60;
    this.state.activeSession.stressIndex = scenario.stressLevel;
    this.state.messages.push({
      id: `msg-${Date.now()}`,
      sessionId: this.state.activeSession.id,
      room: 'global',
      senderId: 'system',
      senderName: 'Administrador Impulsa',
      senderRole: 'admin',
      text: `El Administrador inició el juego: "${scenario.title}" está ahora en vivo.`,
      kind: 'system',
      createdAt: new Date().toISOString(),
    });
    this.writeSync(this.state);
    return this.state.activeSession;
  }

  returnToWaitingRoom(): WorkspaceSnapshot['activeSession'] {
    this.state.activeSession.status = 'sala_espera';
    this.writeSync(this.state);
    return this.state.activeSession;
  }

  controlSession(action: 'pause' | 'resume' | 'finish' | 'boost_stress' | 'calm_stress') {
    const s = this.state.activeSession;
    if (action === 'pause') s.status = 'pausada';
    if (action === 'resume') s.status = 'en_vivo';
    if (action === 'finish') s.status = 'finalizada';
    if (action === 'boost_stress') s.stressIndex = Math.min(100, s.stressIndex + 12);
    if (action === 'calm_stress') s.stressIndex = Math.max(15, s.stressIndex - 12);
    this.writeSync(this.state);
    return s;
  }

  createTask(input: {
    title: string;
    description: string;
    assigneeId: string;
    assignedRole: TeamRole;
    priority: 'normal' | 'alta' | 'urgente';
    dueMinutes: number;
    creatorId?: string;
  }): TaskItem {
    const task: TaskItem = {
      id: `task-${Date.now()}`,
      sessionId: this.state.activeSession.id,
      title: input.title.trim(),
      description: input.description.trim(),
      assigneeId: input.assigneeId,
      assignedRole: input.assignedRole,
      status: 'pendiente',
      priority: input.priority,
      dueMinutes: Math.max(2, Math.min(60, input.dueMinutes)),
      createdAt: new Date().toISOString(),
    };
    this.state.tasks.unshift(task);
    const assignee = this.state.players.find((p) => p.id === input.assigneeId);
    if (assignee) {
      assignee.stats.tasksAssigned += 1;
      if (assignee.teamRole !== input.assignedRole) {
        assignee.teamRole = input.assignedRole;
      }
    }
    const creator = this.state.players.find((p) => p.id === input.creatorId);
    if (creator) {
      creator.stats.rolesCoordinated += 1;
    }
    this.writeSync(this.state);
    return task;
  }

  updateTask(
    taskId: string,
    patch: { status?: TaskItem['status']; assigneeId?: string; assignedRole?: TeamRole }
  ): { ok: boolean; error?: string; task?: TaskItem } {
    const task = this.state.tasks.find((t) => t.id === taskId);
    if (!task) return { ok: false, error: 'Tarea no encontrada.' };

    if (task.status === 'bloqueada' && patch.status === 'completada') {
      const unresolved = this.state.conflicts.find(
        (c) => c.id === task.blockedByConflictId && c.status !== 'resuelto'
      );
      if (unresolved) {
        return {
          ok: false,
          error: `Tarea bloqueada por el conflicto "${unresolved.title}". Resuelve el conflicto primero.`,
        };
      }
    }

    const wasCompleted = task.status === 'completada';
    if (patch.status) task.status = patch.status;
    if (patch.assigneeId) task.assigneeId = patch.assigneeId;
    if (patch.assignedRole) task.assignedRole = patch.assignedRole;

    if (!wasCompleted && task.status === 'completada') {
      task.completedAt = new Date().toISOString();
      const player = this.state.players.find((p) => p.id === task.assigneeId);
      if (player) {
        player.stats.tasksCompleted += 1;
      }
      this.state.activeSession.objectivesCompleted = Math.min(
        this.state.activeSession.totalObjectives,
        this.state.tasks.filter((t) => t.status === 'completada').length
      );
    }
    this.writeSync(this.state);
    return { ok: true, task };
  }

  injectConflict(input: {
    title: string;
    description: string;
    complexity: 'baja' | 'media' | 'alta';
    affectedTaskId?: string;
    delayImpactMinutes?: number;
  }): ConflictEvent {
    const delayBase =
      input.delayImpactMinutes ??
      (input.complexity === 'alta' ? 20 : input.complexity === 'media' ? 12 : 6);

    const conflict: ConflictEvent = {
      id: `conf-${Date.now()}`,
      sessionId: this.state.activeSession.id,
      title: input.title.trim(),
      description: input.description.trim(),
      complexity: input.complexity,
      status: 'activo',
      affectedTaskId: input.affectedTaskId,
      involvedPlayerIds: this.state.players.slice(0, 3).map((p) => p.id),
      delayMinutesAccrued: delayBase,
      resolutionOptions: [
        {
          id: `opt-${Date.now()}-1`,
          label: 'Mediación colaborativa con redistribución de carga',
          style: 'colaborativa',
          effectiveness: 95,
        },
        {
          id: `opt-${Date.now()}-2`,
          label: 'Resolución directiva inmediata por el líder',
          style: 'directiva',
          effectiveness: 70,
        },
        {
          id: `opt-${Date.now()}-3`,
          label: 'Posponer acuerdo para el final de la sesión',
          style: 'evasiva',
          effectiveness: 20,
        },
      ],
      createdAt: new Date().toISOString(),
    };

    this.state.conflicts.unshift(conflict);

    if (input.affectedTaskId) {
      const task = this.state.tasks.find((t) => t.id === input.affectedTaskId);
      if (task && task.status !== 'completada') {
        task.status = 'bloqueada';
        task.blockedByConflictId = conflict.id;
      }
    }

    this.state.activeSession.stressIndex = Math.min(
      100,
      this.state.activeSession.stressIndex + (input.complexity === 'alta' ? 14 : 8)
    );
    this.state.activeSession.delayRiskMinutes += delayBase;

    this.state.messages.push({
      id: `msg-${Date.now()}`,
      sessionId: this.state.activeSession.id,
      room: 'crisis',
      senderId: 'coach-1',
      senderName: 'Facilitador Impulsa',
      senderRole: 'facilitator',
      text: `Nuevo conflicto (${input.complexity}): ${conflict.title}.`,
      kind: 'intervention',
      createdAt: new Date().toISOString(),
    });

    this.writeSync(this.state);
    return conflict;
  }

  resolveConflict(
    conflictId: string,
    playerId: string,
    optionId: string,
    notes?: string
  ): { ok: boolean; error?: string; summary?: string; conflict?: ConflictEvent } {
    const conflict = this.state.conflicts.find((c) => c.id === conflictId);
    if (!conflict) return { ok: false, error: 'Conflicto no encontrado.' };
    if (conflict.status === 'resuelto') {
      return { ok: false, error: 'Este conflicto ya fue resuelto.' };
    }

    const impact = calculateConflictResolutionImpact(conflict, optionId);
    conflict.delayMinutesAccrued = Math.max(0, conflict.delayMinutesAccrued + impact.delayDelta);
    this.state.activeSession.stressIndex = Math.max(
      15,
      Math.min(100, this.state.activeSession.stressIndex + impact.stressDelta)
    );

    if (impact.resolved) {
      conflict.status = 'resuelto';
      conflict.resolvedByPlayerId = playerId;
      conflict.resolutionNotes = notes?.trim() || impact.summary;
      conflict.resolvedAt = new Date().toISOString();

      if (conflict.affectedTaskId) {
        const task = this.state.tasks.find((t) => t.id === conflict.affectedTaskId);
        if (task && task.status === 'bloqueada') {
          task.status = 'en_progreso';
          task.blockedByConflictId = undefined;
        }
      }

      const resolver = this.state.players.find((p) => p.id === playerId);
      if (resolver) {
        resolver.stats.conflictsResolved += 1;
        resolver.stats.stressPerformanceScore = Math.min(
          100,
          resolver.stats.stressPerformanceScore + 4
        );
      }

      this.state.messages.push({
        id: `msg-${Date.now()}`,
        sessionId: this.state.activeSession.id,
        room: 'crisis',
        senderId: playerId,
        senderName: resolver?.name ?? 'Equipo',
        senderRole: 'player',
        text: `Conflicto resuelto: "${conflict.title}". ${impact.summary}`,
        kind: 'system',
        createdAt: new Date().toISOString(),
      });
    } else {
      conflict.status = 'en_mediacion';
    }

    this.writeSync(this.state);
    return { ok: true, summary: impact.summary, conflict };
  }

  addMessage(input: {
    room: RoomId | 'global';
    senderId: string;
    senderName: string;
    senderRole: UserRole;
    text: string;
    kind?: ChatMessage['kind'];
  }): ChatMessage {
    const msg: ChatMessage = {
      id: `msg-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      sessionId: this.state.activeSession.id,
      room: input.room,
      senderId: input.senderId,
      senderName: input.senderName,
      senderRole: input.senderRole,
      text: input.text.trim(),
      kind: input.kind ?? 'chat',
      createdAt: new Date().toISOString(),
    };
    this.state.messages.push(msg);
    if (this.state.messages.length > 80) {
      this.state.messages = this.state.messages.slice(-80);
    }
    const player = this.state.players.find((p) => p.id === input.senderId);
    if (player) {
      player.stats.messagesSent += 1;
    }
    this.writeSync(this.state);
    return msg;
  }

  addCalendarActivity(input: {
    title: string;
    type: CalendarActivity['type'];
    scheduledFor: string;
    responsibleId: string;
    reminderMinutesBefore: number;
  }): CalendarActivity {
    const resp = this.state.players.find((p) => p.id === input.responsibleId);
    const item: CalendarActivity = {
      id: `cal-${Date.now()}`,
      sessionId: this.state.activeSession.id,
      title: input.title.trim(),
      type: input.type,
      scheduledFor: input.scheduledFor,
      responsibleId: input.responsibleId,
      responsibleName: resp?.name ?? 'Equipo General',
      reminderMinutesBefore: Math.max(0, Math.min(120, input.reminderMinutesBefore)),
      status: 'pendiente',
      participantsCount: this.state.players.length,
    };
    this.state.calendar.push(item);
    this.writeSync(this.state);
    return item;
  }

  updateCalendarStatus(id: string, status: CalendarActivity['status']): CalendarActivity | null {
    const item = this.state.calendar.find((c) => c.id === id);
    if (!item) return null;
    item.status = status;
    this.writeSync(this.state);
    return item;
  }

  addCoachFeedback(input: {
    playerId: string;
    coachName: string;
    note: string;
    competency: CoachFeedback['competency'];
    rating: number;
  }): CoachFeedback | null {
    const player = this.state.players.find((p) => p.id === input.playerId);
    if (!player) return null;
    const clampedRating = Math.max(1, Math.min(100, Math.round(input.rating)));
    const entry: CoachFeedback = {
      id: `fb-${Date.now()}`,
      sessionId: this.state.activeSession.id,
      playerId: player.id,
      playerName: player.name,
      coachName: input.coachName.trim() || 'Coach Impulsa',
      note: input.note.trim(),
      competency: input.competency,
      rating: clampedRating,
      createdAt: new Date().toISOString(),
    };
    this.state.feedback.unshift(entry);
    player.coachRating = clampedRating;
    this.writeSync(this.state);
    return entry;
  }

  triggerConvivencia(input: {
    title: string;
    category: ConvivenciaEvent['category'];
    initiatorId: string;
  }): ConvivenciaEvent {
    const player = this.state.players.find((p) => p.id === input.initiatorId);
    const ev: ConvivenciaEvent = {
      id: `conv-${Date.now()}`,
      sessionId: this.state.activeSession.id,
      title: input.title.trim(),
      category: input.category,
      initiatorName: player?.name ?? 'Equipo',
      participantsCount: this.state.players.length,
      createdAt: new Date().toISOString(),
    };
    this.state.convivencia.unshift(ev);
    if (player) {
      player.stats.convivenciaCount += 1;
    }
    this.state.activeSession.stressIndex = Math.max(15, this.state.activeSession.stressIndex - 6);
    this.state.messages.push({
      id: `msg-${Date.now()}`,
      sessionId: this.state.activeSession.id,
      room: 'lounge',
      senderId: input.initiatorId,
      senderName: player?.name ?? 'Equipo',
      senderRole: 'player',
      text: `Actividad de convivencia iniciada: ${ev.title}.`,
      kind: 'celebration',
      createdAt: new Date().toISOString(),
    });
    this.writeSync(this.state);
    return ev;
  }

  startMinigameRound(): WorkspaceSnapshot['minigame'] {
    const nextRound = this.state.minigame.round + 1;
    const presets = [
      { target: 14, vals: [3, 5, 6, 4] },
      { target: 18, vals: [7, 4, 7, 5] },
      { target: 16, vals: [5, 6, 5, 8] },
    ];
    const preset = presets[nextRound % presets.length];
    this.state.minigame = {
      round: nextRound,
      active: true,
      timeLeftSeconds: 60,
      targetSum: preset.target,
      nodes: [
        { id: 'n1', label: 'Nodo Logística', value: preset.vals[0] },
        { id: 'n2', label: 'Nodo Calidad', value: preset.vals[1] },
        { id: 'n3', label: 'Nodo Cliente', value: preset.vals[2] },
        { id: 'n4', label: 'Nodo Respaldo', value: preset.vals[3] },
      ],
      teamScore: this.state.minigame.teamScore,
      roundsWon: this.state.minigame.roundsWon,
      lastOutcome: `Ronda ${nextRound} activa: alcancen exactamente ${preset.target} puntos cooperando.`,
    };
    this.writeSync(this.state);
    return this.state.minigame;
  }

  claimMinigameNode(nodeId: string, playerId: string): { ok: boolean; minigame: WorkspaceSnapshot['minigame'] } {
    const mg = this.state.minigame;
    if (!mg.active) {
      return { ok: false, minigame: mg };
    }
    const node = mg.nodes.find((n) => n.id === nodeId);
    if (!node) return { ok: false, minigame: mg };

    node.claimedBy = node.claimedBy === playerId ? undefined : playerId;

    const currentSum = mg.nodes.reduce((sum, n) => (n.claimedBy ? sum + n.value : sum), 0);
    const contributors = new Set(mg.nodes.map((n) => n.claimedBy).filter(Boolean));

    if (currentSum === mg.targetSum) {
      mg.active = false;
      mg.roundsWon += 1;
      const bonus = contributors.size >= 2 ? 60 : 35;
      mg.teamScore += bonus;
      mg.lastOutcome = `Objetivo sincronizado (${currentSum}/${mg.targetSum}). +${bonus} pts para el equipo.`;
      for (const pid of contributors) {
        const p = this.state.players.find((pl) => pl.id === pid);
        if (p) {
          p.stats.minigamePoints += Math.round(bonus / contributors.size);
          p.stats.minigameCoopAssists += 1;
        }
      }
      const actor = this.state.players.find((pl) => pl.id === playerId);
      if (actor && !contributors.has(playerId)) {
        actor.stats.minigamePoints += 20;
      }
    } else if (currentSum > mg.targetSum) {
      mg.lastOutcome = `Suma excedida (${currentSum}/${mg.targetSum}). Desmarquen un nodo para ajustar.`;
    } else {
      mg.lastOutcome = `Suma actual: ${currentSum} de ${mg.targetSum}.`;
    }

    this.writeSync(this.state);
    return { ok: true, minigame: mg };
  }
}
