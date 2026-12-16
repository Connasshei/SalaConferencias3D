import { useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Headphones,
  Mic,
  MicOff,
  Play,
  Send,
  UserCog,
  Volume2,
} from 'lucide-react';
import type {
  ChatMessage,
  ConnectedActor,
  PlayerProfile,
  Scenario,
  TeamRole,
  UserRole,
} from '../shared/types';
import { buildRoomInviteUrl, TEAM_ROLES } from '../shared/roomRules';

interface WaitingRoomViewProps {
  userRole: UserRole;
  myClientId: string;
  roomCode: string;
  roomName?: string;
  currentPlayer?: PlayerProfile;
  players: PlayerProfile[];
  scenarios: Scenario[];
  activeScenarioId: string;
  connectedActors: ConnectedActor[];
  messages: ChatMessage[];
  voiceEnabled: boolean;
  micLevel: number;
  micTested: boolean;
  isReady: boolean;
  audioError: string;
  onToggleReady: () => void;
  onToggleVoice: () => void;
  onTestMicLoopback: () => Promise<void>;
  onTestSpeakerTone: () => Promise<void>;
  onOpenAvatarModal: () => void;
  onSendMessage: (text: string) => Promise<void>;
  onAdminAssignActorRole: (
    targetClientId: string,
    payload: { role?: UserRole; teamRole?: TeamRole }
  ) => Promise<void>;
  onAdminBeginGame: (scenarioId: string) => Promise<void>;
}

export function WaitingRoomView({
  userRole,
  myClientId,
  roomCode,
  roomName,
  currentPlayer,
  players,
  scenarios,
  activeScenarioId,
  connectedActors,
  messages,
  voiceEnabled,
  micLevel,
  micTested,
  isReady,
  audioError,
  onToggleReady,
  onToggleVoice,
  onTestMicLoopback,
  onTestSpeakerTone,
  onOpenAvatarModal,
  onSendMessage,
  onAdminAssignActorRole,
  onAdminBeginGame,
}: WaitingRoomViewProps) {
  const [selectedScenarioId, setSelectedScenarioId] = useState(activeScenarioId);
  const [draft, setDraft] = useState('');
  const [copied, setCopied] = useState(false);
  const [testingLoopback, setTestingLoopback] = useState(false);

  const activeScenario = scenarios.find((s) => s.id === selectedScenarioId) ?? scenarios[0];
  const lobbyMessages = messages.filter((m) => m.room === 'lobby' || m.room === 'global');

  const copyInvite = async () => {
    const url = buildRoomInviteUrl(window.location.origin, window.location.pathname, roomCode);
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      // Clipboard fallback ignored cleanly
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  const handleLoopback = async () => {
    setTestingLoopback(true);
    await onTestMicLoopback();
    setTestingLoopback(false);
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim()) return;
    const text = draft.trim();
    setDraft('');
    await onSendMessage(text);
  };

  return (
    <div className="h-full overflow-y-auto bg-slate-50 px-4 py-5 sm:px-6">
      <div className="mx-auto max-w-5xl space-y-4">
        {/* Compact Room Strip */}
        <section className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-white px-5 py-4 sm:flex-row sm:items-center">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span className="font-mono-tabular font-bold text-blue-700">Código: {roomCode}</span>
              <span aria-hidden="true">·</span>
              <span>{activeScenario?.title} ({activeScenario?.durationMinutes} min)</span>
            </div>
            <h1 className="mt-0.5 truncate text-xl font-bold text-slate-900">
              {roomName || 'Sala de espera'}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={copyInvite}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
            >
              <Copy className="h-3.5 w-3.5" />
              <span>{copied ? 'Enlace copiado' : 'Copiar invitación'}</span>
            </button>

            {userRole === 'admin' ? (
              <>
                <label htmlFor="lobby-scenario-select" className="sr-only">
                  Escenario de la partida
                </label>
                <select
                  id="lobby-scenario-select"
                  value={selectedScenarioId}
                  onChange={(e) => setSelectedScenarioId(e.target.value)}
                  className="max-w-[200px] truncate rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium text-slate-800"
                >
                  {scenarios.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.title}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => onAdminBeginGame(selectedScenarioId)}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                >
                  <Play className="h-3.5 w-3.5" />
                  <span>Iniciar partida</span>
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={onToggleReady}
                className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-3.5 py-2 text-xs font-semibold ${
                  isReady
                    ? 'border-emerald-600 bg-emerald-600 text-white'
                    : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50'
                }`}
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>{isReady ? 'Listo' : 'Marcar listo'}</span>
              </button>
            )}
          </div>
        </section>

        {/* Slim Audio Check Bar */}
        <section className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onToggleVoice}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                voiceEnabled
                  ? 'border-emerald-600 bg-emerald-600 text-white'
                  : 'border-blue-600 bg-blue-600 text-white hover:bg-blue-700'
              }`}
            >
              {voiceEnabled ? <Mic className="h-3.5 w-3.5" /> : <MicOff className="h-3.5 w-3.5" />}
              <span>{voiceEnabled ? 'Micrófono activo' : 'Activar micrófono'}</span>
            </button>
            <button
              type="button"
              onClick={handleLoopback}
              disabled={testingLoopback}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-60"
            >
              <Headphones className="h-3.5 w-3.5 text-blue-600" />
              <span>{testingLoopback ? 'Grabando...' : 'Probar mi voz'}</span>
            </button>
            <button
              type="button"
              onClick={onTestSpeakerTone}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50"
            >
              <Volume2 className="h-3.5 w-3.5 text-slate-600" />
              <span>Probar audio</span>
            </button>
            {userRole === 'player' && currentPlayer && (
              <button
                type="button"
                onClick={onOpenAvatarModal}
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50"
              >
                <UserCog className="h-3.5 w-3.5" />
                <span>Avatar</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2.5 text-xs text-slate-600">
            <span>Nivel:</span>
            <div className="h-2 w-24 overflow-hidden rounded-full bg-slate-200">
              <div
                className={`h-full transition-all duration-75 ${
                  micLevel > 12 ? 'bg-emerald-500' : 'bg-blue-500'
                }`}
                style={{ width: `${Math.max(4, micLevel)}%` }}
              />
            </div>
            <span className="font-mono-tabular font-semibold text-slate-800">
              {micTested ? 'OK' : `${micLevel}%`}
            </span>
          </div>
        </section>

        {audioError && (
          <p
            role="alert"
            className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2 text-xs font-medium text-amber-900"
          >
            {audioError}
          </p>
        )}

        {/* Main 2-Column Workspace: Unified Participants + Chat */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
          {/* Unified Participants & Admin Role Assignment */}
          <section className="rounded-xl border border-slate-200 bg-white p-4 lg:col-span-3">
            <div className="mb-3 flex items-center justify-between border-b border-slate-200 pb-2.5">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Participantes conectados ({connectedActors.length})
                </h2>
                <p className="text-xs text-slate-500">
                  {userRole === 'admin'
                    ? 'Asigna el perfil y rol en equipo de cada participante antes de iniciar.'
                    : 'El Administrador asignará los roles e iniciará la partida.'}
                </p>
              </div>
            </div>

            {connectedActors.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-500">
                Esperando participantes en la sala...
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {connectedActors.map((actor) => {
                  const playerObj = actor.playerId
                    ? players.find((p) => p.id === actor.playerId)
                    : undefined;
                  const isMe = actor.clientId === myClientId;
                  const canAdminAssign = userRole === 'admin' && actor.role !== 'admin';

                  return (
                    <div
                      key={actor.clientId}
                      data-actor-client-id={actor.clientId}
                      data-speaking={String(!!actor.speaking)}
                      className="flex flex-col justify-between gap-2 py-2.5 sm:flex-row sm:items-center"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                          <span className="truncate">
                            {actor.displayName}
                            {isMe ? ' (Tú)' : ''}
                          </span>
                          {actor.speaking && (
                            <Mic
                              data-testid="speaker-indicator"
                              aria-label="Hablando"
                              className="h-3.5 w-3.5 shrink-0 animate-pulse text-emerald-600"
                            />
                          )}
                        </div>
                        <div className="text-xs text-slate-500">
                          {actor.voiceEnabled ? 'Mic activo' : 'Silenciado'}
                          {actor.role !== 'admin' && (actor.ready ? ' · Listo' : ' · Esperando')}
                        </div>
                      </div>

                      {canAdminAssign ? (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <select
                            aria-label={`Perfil de ${actor.displayName}`}
                            value={actor.role}
                            onChange={(e) =>
                              onAdminAssignActorRole(actor.clientId, {
                                role: e.target.value as UserRole,
                              })
                            }
                            className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-800"
                          >
                            <option value="player">Jugador</option>
                            <option value="facilitator">Facilitador</option>
                          </select>
                          {actor.role === 'player' && (
                            <select
                              aria-label={`Rol en equipo de ${actor.displayName}`}
                              value={playerObj?.teamRole || 'Coordinador Técnico'}
                              onChange={(e) =>
                                onAdminAssignActorRole(actor.clientId, {
                                  teamRole: e.target.value as TeamRole,
                                })
                              }
                              className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-800"
                            >
                              {TEAM_ROLES.map((r) => (
                                <option key={r} value={r}>
                                  {r}
                                </option>
                              ))}
                            </select>
                          )}
                        </div>
                      ) : (
                        <div className="text-right text-xs font-medium text-slate-700">
                          {actor.role === 'admin'
                            ? 'Administrador'
                            : actor.role === 'facilitator'
                              ? 'Facilitador / Coach'
                              : playerObj?.teamRole || 'Jugador'}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Compact Lobby Chat */}
          <section className="flex h-[360px] flex-col rounded-xl border border-slate-200 bg-white p-4 lg:col-span-2 lg:h-[400px]">
            <h2 className="border-b border-slate-200 pb-2.5 text-sm font-semibold text-slate-900">
              Chat de sala
            </h2>

            <div className="my-2.5 flex-1 space-y-2 overflow-y-auto rounded-lg bg-slate-50 p-2.5">
              {lobbyMessages.length === 0 ? (
                <p className="py-6 text-center text-xs text-slate-500">Sin mensajes aún.</p>
              ) : (
                lobbyMessages.map((m) => (
                  <div key={m.id} className="rounded-md border border-slate-200 bg-white p-2 text-xs">
                    <span className="font-semibold text-slate-900">{m.senderName}: </span>
                    <span className="text-slate-700">{m.text}</span>
                  </div>
                ))
              )}
            </div>

            <form onSubmit={handleSend} className="flex items-center gap-2">
              <label htmlFor="lobby-chat-input" className="sr-only">
                Mensaje de sala de espera
              </label>
              <input
                id="lobby-chat-input"
                type="text"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="Escribir mensaje..."
                className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs text-slate-900 focus:border-blue-600 focus:outline-none"
              />
              <button
                type="submit"
                aria-label="Enviar mensaje en sala de espera"
                className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
              >
                <Send className="h-3.5 w-3.5" />
                <span>Enviar</span>
              </button>
            </form>
          </section>
        </div>
      </div>
    </div>
  );
}
