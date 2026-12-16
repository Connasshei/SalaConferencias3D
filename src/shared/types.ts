export type UserRole = 'admin' | 'facilitator' | 'player';

export type RoomId = 'lobby' | 'meeting' | 'crisis' | 'lounge' | 'arena';

export type TeamRole =
  | 'Líder de Proyecto'
  | 'Coordinador Técnico'
  | 'Mediador de Conflictos'
  | 'Analista de Entregas'
  | 'Especialista UX';

export type ComplexityLevel = 'baja' | 'media' | 'alta' | 'critica';

export interface AvatarConfig {
  skinColor: string;
  shirtColor: string;
  pantsColor: string;
  hairColor: string;
  accessory: 'none' | 'glasses' | 'headphones' | 'cap' | 'visor';
}

export interface Company {
  id: string;
  name: string;
  industry: string;
  maxConcurrentPlayers: number;
  createdAt: string;
}

export interface Team {
  id: string;
  companyId: string;
  name: string;
  department: string;
}

export interface ConflictTemplate {
  title: string;
  description: string;
  complexity: 'baja' | 'media' | 'alta';
  delayImpactMinutes: number;
}

export interface Scenario {
  id: string;
  title: string;
  description: string;
  complexity: ComplexityLevel;
  durationMinutes: number;
  stressLevel: number;
  objectives: string[];
  conflictTemplates: ConflictTemplate[];
}

export interface PlayerStats {
  tasksCompleted: number;
  tasksAssigned: number;
  rolesCoordinated: number;
  conflictsResolved: number;
  avgResponseSeconds: number;
  stressPerformanceScore: number;
  minigamePoints: number;
  minigameCoopAssists: number;
  messagesSent: number;
  convivenciaCount: number;
}

export interface PlayerProfile {
  id: string;
  name: string;
  companyId: string;
  teamId: string;
  teamRole: TeamRole;
  avatar: AvatarConfig;
  room: RoomId;
  x: number;
  y?: number;
  z: number;
  yaw: number;
  online: boolean;
  voiceActive: boolean;
  consentAccepted: boolean;
  teleportSeq?: number;
  stats: PlayerStats;
  coachRating?: number;
}

export type VoiceChannel = 'proximity' | 'room' | 'global' | 'direct';

export type ListenMode = 'default' | 'all' | 'selected';

export interface ConnectedActor {
  clientId: string;
  role: UserRole;
  playerId?: string;
  teamRole?: TeamRole;
  displayName: string;
  room: RoomId;
  x?: number;
  z?: number;
  voiceChannel: VoiceChannel;
  directTargetClientId?: string | null;
  listenMode?: ListenMode;
  listenTargetClientIds?: string[];
  ready: boolean;
  voiceEnabled: boolean;
  micTested: boolean;
  speaking: boolean;
  joinedAt: string;
}

export interface TaskItem {
  id: string;
  sessionId: string;
  title: string;
  description: string;
  assigneeId: string;
  assignedRole: TeamRole;
  status: 'pendiente' | 'en_progreso' | 'bloqueada' | 'completada';
  priority: 'normal' | 'alta' | 'urgente';
  dueMinutes: number;
  blockedByConflictId?: string;
  createdAt: string;
  completedAt?: string;
}

export interface ResolutionOption {
  id: string;
  label: string;
  style: 'colaborativa' | 'directiva' | 'evasiva';
  effectiveness: number;
}

export interface ConflictEvent {
  id: string;
  sessionId: string;
  title: string;
  description: string;
  complexity: 'baja' | 'media' | 'alta';
  status: 'activo' | 'en_mediacion' | 'resuelto';
  affectedTaskId?: string;
  involvedPlayerIds: string[];
  delayMinutesAccrued: number;
  resolutionOptions: ResolutionOption[];
  resolvedByPlayerId?: string;
  resolutionNotes?: string;
  createdAt: string;
  resolvedAt?: string;
}

export interface ChatMessage {
  id: string;
  sessionId: string;
  room: RoomId | 'global';
  senderId: string;
  senderName: string;
  senderRole: UserRole;
  text: string;
  kind: 'chat' | 'intervention' | 'system' | 'celebration';
  createdAt: string;
}

export interface CalendarActivity {
  id: string;
  sessionId: string;
  title: string;
  type: 'tarea' | 'simulacion' | 'minijuego' | 'convivencia';
  scheduledFor: string;
  responsibleId: string;
  responsibleName: string;
  reminderMinutesBefore: number;
  status: 'pendiente' | 'en_curso' | 'completada';
  participantsCount: number;
}

export interface CoachFeedback {
  id: string;
  sessionId: string;
  playerId: string;
  playerName: string;
  coachName: string;
  note: string;
  competency: 'liderazgo' | 'resolucion_conflictos' | 'comunicacion' | 'bajo_estres';
  rating: number;
  createdAt: string;
}

export interface ConvivenciaEvent {
  id: string;
  sessionId: string;
  title: string;
  category: 'pausa_activa' | 'celebracion' | 'rompehielos' | 'reconocimiento';
  initiatorName: string;
  participantsCount: number;
  createdAt: string;
}

export interface MinigameState {
  round: number;
  active: boolean;
  timeLeftSeconds: number;
  targetSum: number;
  nodes: { id: string; label: string; value: number; claimedBy?: string }[];
  teamScore: number;
  roundsWon: number;
  lastOutcome?: string;
}

export interface SimulationSession {
  id: string;
  roomCode: string;
  roomName?: string;
  companyId: string;
  teamId: string;
  scenarioId: string;
  status: 'sala_espera' | 'programada' | 'en_vivo' | 'pausada' | 'finalizada';
  startedAt: string;
  remainingSeconds: number;
  stressIndex: number;
  objectivesCompleted: number;
  totalObjectives: number;
  delayRiskMinutes: number;
}

export interface LeadershipEvaluation {
  playerId: string;
  playerName: string;
  teamRole: TeamRole;
  goalAchievementScore: number;
  responseSpeedScore: number;
  stressResilienceScore: number;
  conflictResolutionScore: number;
  collaborationScore: number;
  overallLeadershipIndex: number;
  tier: 'Líder Potencial Alto' | 'Líder Emergente' | 'Colaborador Sólido';
  coachRating?: number;
  alignmentDelta?: number;
  biasAuditNote: string;
}

export interface DelayMetrics {
  activeBlockers: number;
  blockedTasksCount: number;
  totalDelayMinutes: number;
  preventedDelayMinutes: number;
  riskLevel: 'nominal' | 'precaucion' | 'critico';
  alertMessage: string;
}

export interface WorkspaceSnapshot {
  companies: Company[];
  teams: Team[];
  scenarios: Scenario[];
  activeSession: SimulationSession;
  players: PlayerProfile[];
  connectedActors?: ConnectedActor[];
  tasks: TaskItem[];
  conflicts: ConflictEvent[];
  messages: ChatMessage[];
  calendar: CalendarActivity[];
  feedback: CoachFeedback[];
  convivencia: ConvivenciaEvent[];
  minigame: MinigameState;
}
