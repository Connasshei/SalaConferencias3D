import { useState } from 'react';
import { Eye, Flame, MessageSquarePlus, Pause, Play, ShieldAlert, Sparkles } from 'lucide-react';
import type {
  CoachFeedback,
  PlayerProfile,
  RoomId,
  SimulationSession,
  TaskItem,
} from '../shared/types';
import { ROOM_METADATA } from '../shared/leadershipEngine';

interface FacilitatorPanelProps {
  session: SimulationSession;
  players: PlayerProfile[];
  tasks: TaskItem[];
  feedback: CoachFeedback[];
  cameraFocusRoom: RoomId | null;
  onSetCameraFocus: (room: RoomId | null) => void;
  onControlSession: (
    action: 'pause' | 'resume' | 'finish' | 'boost_stress' | 'calm_stress'
  ) => Promise<void>;
  onInjectConflict: (payload: {
    title: string;
    description: string;
    complexity: 'baja' | 'media' | 'alta';
    affectedTaskId?: string;
  }) => Promise<void>;
  onSendIntervention: (room: RoomId | 'global', text: string) => Promise<void>;
  onSubmitFeedback: (payload: {
    playerId: string;
    coachName: string;
    note: string;
    competency: CoachFeedback['competency'];
    rating: number;
  }) => Promise<void>;
}

export function FacilitatorPanel({
  session,
  players,
  tasks,
  feedback,
  cameraFocusRoom,
  onSetCameraFocus,
  onControlSession,
  onInjectConflict,
  onSendIntervention,
  onSubmitFeedback,
}: FacilitatorPanelProps) {
  const [tab, setTab] = useState<'observe' | 'conflict' | 'feedback'>('observe');

  const [conflictTitle, setConflictTitle] = useState('');
  const [conflictDesc, setConflictDesc] = useState('');
  const [conflictComplexity, setConflictComplexity] = useState<'baja' | 'media' | 'alta'>('media');
  const [affectedTaskId, setAffectedTaskId] = useState('');
  const [conflictError, setConflictError] = useState('');

  const [interventionRoom, setInterventionRoom] = useState<RoomId | 'global'>('global');
  const [interventionText, setInterventionText] = useState('');

  const [fbPlayerId, setFbPlayerId] = useState(players[0]?.id ?? '');
  const [fbCompetency, setFbCompetency] = useState<CoachFeedback['competency']>('liderazgo');
  const [fbRating, setFbRating] = useState(82);
  const [fbNote, setFbNote] = useState('');
  const [fbError, setFbError] = useState('');

  const handleInject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!conflictTitle.trim() || !conflictDesc.trim()) {
      setConflictError('Completa el título y descripción.');
      return;
    }
    setConflictError('');
    await onInjectConflict({
      title: conflictTitle.trim(),
      description: conflictDesc.trim(),
      complexity: conflictComplexity,
      affectedTaskId: affectedTaskId || undefined,
    });
    setConflictTitle('');
    setConflictDesc('');
    setAffectedTaskId('');
  };

  const handleIntervention = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!interventionText.trim()) return;
    await onSendIntervention(interventionRoom, interventionText.trim());
    setInterventionText('');
  };

  const handleFeedback = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fbNote.trim()) {
      setFbError('Escribe la observación de coaching.');
      return;
    }
    setFbError('');
    await onSubmitFeedback({
      playerId: fbPlayerId,
      coachName: 'Lucía Vega (Coach)',
      note: fbNote.trim(),
      competency: fbCompetency,
      rating: fbRating,
    });
    setFbNote('');
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between border-b border-slate-200 pb-3">
        <div className="flex items-center gap-2">
          <Eye className="h-4 w-4 text-blue-600" />
          <h2 className="text-base font-semibold text-slate-900">Panel Facilitador</h2>
        </div>
        <span className="font-mono-tabular text-xs font-semibold text-slate-700">
          Estrés: {session.stressIndex}%
        </span>
      </div>

      {/* Sub-tabs to avoid stacked wall of forms */}
      <div className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1">
        <button
          type="button"
          onClick={() => setTab('observe')}
          className={`rounded-md px-2 py-1.5 text-xs font-semibold ${
            tab === 'observe' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Observación
        </button>
        <button
          type="button"
          onClick={() => setTab('conflict')}
          className={`rounded-md px-2 py-1.5 text-xs font-semibold ${
            tab === 'conflict' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Conflicto
        </button>
        <button
          type="button"
          onClick={() => setTab('feedback')}
          className={`rounded-md px-2 py-1.5 text-xs font-semibold ${
            tab === 'feedback' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Evaluación
        </button>
      </div>

      {tab === 'observe' && (
        <div className="space-y-4">
          <div className="space-y-2">
            <div className="text-xs font-medium text-slate-700">Enfoque de cámara</div>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => onSetCameraFocus(null)}
                className={`rounded-md border px-2.5 py-1 text-xs font-medium ${
                  cameraFocusRoom === null
                    ? 'border-blue-600 bg-blue-50 text-blue-800'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                Vista general
              </button>
              {(['lobby', 'meeting', 'crisis', 'lounge', 'arena'] as RoomId[]).map((room) => (
                <button
                  key={room}
                  type="button"
                  onClick={() => onSetCameraFocus(room)}
                  className={`rounded-md border px-2.5 py-1 text-xs font-medium ${
                    cameraFocusRoom === room
                      ? 'border-blue-600 bg-blue-50 text-blue-800'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  {ROOM_METADATA[room].shortLabel}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {session.status === 'en_vivo' ? (
              <button
                type="button"
                onClick={() => onControlSession('pause')}
                className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
              >
                <Pause className="h-3.5 w-3.5" />
                <span>Pausar</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onControlSession('resume')}
                className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-md bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                <Play className="h-3.5 w-3.5" />
                <span>Reanudar</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onControlSession('boost_stress')}
              className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-md border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100"
            >
              <Flame className="h-3.5 w-3.5" />
              <span>Subir estrés</span>
            </button>
          </div>

          <form onSubmit={handleIntervention} className="space-y-2 border-t border-slate-200 pt-3">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-800">
              <MessageSquarePlus className="h-3.5 w-3.5 text-blue-600" />
              <span>Intervención en vivo</span>
            </div>
            <select
              aria-label="Sala destino de intervención"
              value={interventionRoom}
              onChange={(e) => setInterventionRoom(e.target.value as RoomId | 'global')}
              className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
            >
              <option value="global">Todas las salas</option>
              {(['lobby', 'meeting', 'crisis', 'lounge', 'arena'] as RoomId[]).map((r) => (
                <option key={r} value={r}>
                  {ROOM_METADATA[r].label}
                </option>
              ))}
            </select>
            <div className="flex gap-2">
              <input
                type="text"
                value={interventionText}
                onChange={(e) => setInterventionText(e.target.value)}
                placeholder="Mensaje guía del coach..."
                className="min-w-0 flex-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
              />
              <button
                type="submit"
                className="whitespace-nowrap rounded-md bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
              >
                Enviar
              </button>
            </div>
          </form>
        </div>
      )}

      {tab === 'conflict' && (
        <form onSubmit={handleInject} className="space-y-2.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
            <ShieldAlert className="h-4 w-4 text-amber-600" />
            <span>Inyectar conflicto al equipo</span>
          </div>
          <div>
            <label htmlFor="coach-conf-title" className="block text-xs font-medium text-slate-700">
              Título
            </label>
            <input
              id="coach-conf-title"
              type="text"
              value={conflictTitle}
              onChange={(e) => setConflictTitle(e.target.value)}
              placeholder="Ej. Disputa por presupuesto de QA"
              className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
            />
          </div>
          <div>
            <label htmlFor="coach-conf-desc" className="block text-xs font-medium text-slate-700">
              Descripción
            </label>
            <textarea
              id="coach-conf-desc"
              rows={2}
              value={conflictDesc}
              onChange={(e) => setConflictDesc(e.target.value)}
              placeholder="Detalla el desacuerdo entre roles..."
              className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="coach-conf-comp" className="block text-xs font-medium text-slate-700">
                Complejidad
              </label>
              <select
                id="coach-conf-comp"
                value={conflictComplexity}
                onChange={(e) => setConflictComplexity(e.target.value as 'baja' | 'media' | 'alta')}
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-900"
              >
                <option value="baja">Baja</option>
                <option value="media">Media</option>
                <option value="alta">Alta</option>
              </select>
            </div>
            <div>
              <label htmlFor="coach-conf-task" className="block text-xs font-medium text-slate-700">
                Bloquear tarea
              </label>
              <select
                id="coach-conf-task"
                value={affectedTaskId}
                onChange={(e) => setAffectedTaskId(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-900"
              >
                <option value="">Ninguna</option>
                {tasks
                  .filter((t) => t.status !== 'completada')
                  .map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title}
                    </option>
                  ))}
              </select>
            </div>
          </div>
          {conflictError && <p className="text-xs font-medium text-red-600">{conflictError}</p>}
          <button
            type="submit"
            className="w-full whitespace-nowrap rounded-md bg-amber-600 px-3 py-2 text-xs font-semibold text-white hover:bg-amber-700"
          >
            Lanzar conflicto
          </button>
        </form>
      )}

      {tab === 'feedback' && (
        <div className="space-y-3">
          <form onSubmit={handleFeedback} className="space-y-2.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-900">
              <Sparkles className="h-4 w-4 text-blue-600" />
              <span>Valoración de liderazgo</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label htmlFor="fb-player-select" className="block text-xs font-medium text-slate-700">
                  Colaborador
                </label>
                <select
                  id="fb-player-select"
                  value={fbPlayerId}
                  onChange={(e) => setFbPlayerId(e.target.value)}
                  className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-900"
                >
                  {players.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="fb-comp-select" className="block text-xs font-medium text-slate-700">
                  Competencia
                </label>
                <select
                  id="fb-comp-select"
                  value={fbCompetency}
                  onChange={(e) => setFbCompetency(e.target.value as CoachFeedback['competency'])}
                  className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-900"
                >
                  <option value="liderazgo">Liderazgo</option>
                  <option value="resolucion_conflictos">Conflictos</option>
                  <option value="comunicacion">Comunicación</option>
                  <option value="bajo_estres">Bajo estrés</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="fb-rating-range" className="block text-xs font-medium text-slate-700">
                Nota: <span className="font-mono-tabular font-semibold">{fbRating}/100</span>
              </label>
              <input
                id="fb-rating-range"
                type="range"
                min={20}
                max={100}
                value={fbRating}
                onChange={(e) => setFbRating(Number(e.target.value))}
                className="mt-1 w-full accent-blue-600"
              />
            </div>

            <textarea
              rows={2}
              value={fbNote}
              onChange={(e) => setFbNote(e.target.value)}
              placeholder="Observación para el reporte..."
              className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
            />
            {fbError && <p className="text-xs font-medium text-red-600">{fbError}</p>}
            <button
              type="submit"
              className="w-full whitespace-nowrap rounded-md bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700"
            >
              Guardar valoración
            </button>
          </form>

          <div className="space-y-2 border-t border-slate-200 pt-2.5">
            {feedback.slice(0, 3).map((item) => (
              <div key={item.id} className="rounded-md border border-slate-200 bg-slate-50 p-2 text-xs">
                <div className="flex justify-between font-semibold text-slate-900">
                  <span>{item.playerName}</span>
                  <span className="font-mono-tabular text-blue-700">{item.rating}/100</span>
                </div>
                <p className="mt-0.5 text-slate-600">{item.note}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
