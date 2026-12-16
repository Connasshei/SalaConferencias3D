import { useState } from 'react';
import { Crown, Mic, MicOff, Radio, Send, ShieldCheck, Volume2, VolumeX } from 'lucide-react';
import type {
  ChatMessage,
  ConnectedActor,
  ListenMode,
  PlayerProfile,
  RoomId,
  SimulationSession,
  TeamRole,
  UserRole,
  VoiceChannel,
} from '../shared/types';
import { ROOM_METADATA } from '../shared/leadershipEngine';
import { computePeerAudioMix, PROXIMITY_MAX_DIST } from '../shared/officePhysics';
import { enrichAudioActor } from '../utils/voiceManager';

interface CommunicationPanelProps {
  messages: ChatMessage[];
  currentRoom: RoomId;
  players: PlayerProfile[];
  connectedActors: ConnectedActor[];
  myClientId: string;
  currentPlayerId: string;
  currentTeamRole?: TeamRole;
  sessionStatus: SimulationSession['status'];
  senderName: string;
  senderRole: UserRole;
  voiceActive: boolean;
  voiceChannel: VoiceChannel;
  directTargetClientId: string | null;
  listenMode: ListenMode;
  listenTargetClientIds: string[];
  micLevel: number;
  audioError: string;
  onToggleVoice: () => void;
  onChangeVoiceChannel: (channel: VoiceChannel) => void;
  onChangeDirectTarget: (targetClientId: string | null) => void;
  onChangeListenMode: (mode: ListenMode) => void;
  onToggleListenTarget: (targetClientId: string) => void;
  onSendMessage: (room: RoomId | 'global', text: string) => Promise<void>;
  onTeleportRoom: (room: RoomId) => void;
}

function describeMixStatus(
  canHear: boolean,
  volume: number,
  reason: string
): string {
  if (!canHear) {
    if (reason === 'proximity_out_of_range') return `Fuera de rango (>${PROXIMITY_MAX_DIST}m)`;
    if (reason === 'admin_muted') return 'Silenciado por ti';
    if (reason === 'direct_blocked') return 'En llamada privada';
    return 'Otra sala';
  }
  const pct = Math.round(volume * 100);
  if (reason === 'direct_private') return 'Directo 1-a-1';
  if (reason === 'leader_monitor') return `Escucha líder · ${pct}%`;
  if (reason === 'admin_selected' || reason === 'admin_all') return `Audio admin · ${pct}%`;
  return `${pct}%`;
}

export function CommunicationPanel({
  messages,
  currentRoom,
  players,
  connectedActors,
  myClientId,
  currentPlayerId,
  currentTeamRole,
  sessionStatus,
  senderName,
  senderRole,
  voiceActive,
  voiceChannel,
  directTargetClientId,
  listenMode,
  listenTargetClientIds,
  micLevel,
  audioError,
  onToggleVoice,
  onChangeVoiceChannel,
  onChangeDirectTarget,
  onChangeListenMode,
  onToggleListenTarget,
  onSendMessage,
  onTeleportRoom,
}: CommunicationPanelProps) {
  const [channel, setChannel] = useState<RoomId | 'global'>(currentRoom);
  const [draft, setDraft] = useState('');

  const isLeader = senderRole === 'player' && currentTeamRole === 'Líder de Proyecto';
  const selfPlayer = players.find((p) => p.id === currentPlayerId);
  const selfActor: ConnectedActor =
    connectedActors.find((a) => a.clientId === myClientId) ?? {
      clientId: myClientId || 'self',
      role: senderRole,
      playerId: senderRole === 'player' ? currentPlayerId : undefined,
      teamRole: currentTeamRole ?? selfPlayer?.teamRole,
      displayName: senderName,
      room: currentRoom,
      x: selfPlayer?.x,
      z: selfPlayer?.z,
      voiceChannel,
      directTargetClientId,
      listenMode,
      listenTargetClientIds,
      ready: true,
      voiceEnabled: voiceActive,
      micTested: true,
      speaking: false,
      joinedAt: '',
    };

  const remoteActors = connectedActors.filter((a) => a.clientId !== myClientId);
  const enrichedSelf = enrichAudioActor(
    {
      ...selfActor,
      voiceChannel,
      directTargetClientId,
      listenMode,
      listenTargetClientIds,
    },
    players
  );

  const peerMixes = remoteActors.map((peer) => {
    const mix = computePeerAudioMix(enrichedSelf, enrichAudioActor(peer, players), sessionStatus);
    const linkedPlayer = peer.playerId ? players.find((p) => p.id === peer.playerId) : undefined;
    return { peer, mix, linkedPlayer };
  });

  const filtered = messages.filter(
    (m) => channel === 'global' || m.room === channel || m.room === 'global'
  );
  const roomSpeakers = players.filter((p) => p.room === (channel === 'global' ? currentRoom : channel));

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft.trim()) return;
    const text = draft.trim();
    setDraft('');
    await onSendMessage(channel, text);
  };

  return (
    <div className="flex h-full flex-col space-y-3.5">
      <div className="flex items-center justify-between border-b border-slate-200 pb-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Comunicación y voz</h2>
          <p className="text-xs text-slate-500">
            {senderRole === 'admin'
              ? 'Control de escucha y chat en vivo.'
              : isLeader
                ? 'Voz por proximidad, escucha al equipo y directo.'
                : 'Voz espacial por cercanía y chat de sala.'}
          </p>
        </div>
        <button
          type="button"
          onClick={onToggleVoice}
          aria-label={voiceActive ? 'Silenciar micrófono' : 'Activar micrófono'}
          className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
            voiceActive
              ? 'border-emerald-600 bg-emerald-600 text-white'
              : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
          }`}
        >
          {voiceActive ? <Mic className="h-3.5 w-3.5" /> : <MicOff className="h-3.5 w-3.5" />}
          <span>{voiceActive ? 'Voz activa' : 'Activar voz'}</span>
        </button>
      </div>

      {/* Audio Channel & Spatial/Role Routing */}
      <div className="space-y-2.5 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1 font-semibold text-slate-700">
            <Radio className="h-3.5 w-3.5 text-blue-600" />
            Modo de voz:
          </span>
          <div className="flex flex-wrap gap-1">
            {senderRole === 'player' ? (
              <>
                <button
                  type="button"
                  onClick={() => onChangeVoiceChannel('proximity')}
                  className={`rounded px-2 py-1 text-xs font-medium ${
                    voiceChannel === 'proximity'
                      ? 'bg-blue-600 text-white'
                      : 'border border-slate-300 bg-white text-slate-700'
                  }`}
                >
                  Proximidad
                </button>
                <button
                  type="button"
                  onClick={() => onChangeVoiceChannel('room')}
                  className={`rounded px-2 py-1 text-xs font-medium ${
                    voiceChannel === 'room'
                      ? 'bg-slate-900 text-white'
                      : 'border border-slate-300 bg-white text-slate-700'
                  }`}
                >
                  Solo sala
                </button>
                {isLeader && (
                  <button
                    type="button"
                    onClick={() => onChangeVoiceChannel('global')}
                    className={`rounded px-2 py-1 text-xs font-medium ${
                      voiceChannel === 'global'
                        ? 'bg-indigo-600 text-white'
                        : 'border border-slate-300 bg-white text-slate-700'
                    }`}
                  >
                    Global
                  </button>
                )}
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => onChangeVoiceChannel('global')}
                  className={`rounded px-2 py-1 text-xs font-medium ${
                    voiceChannel === 'global'
                      ? 'bg-blue-600 text-white'
                      : 'border border-slate-300 bg-white text-slate-700'
                  }`}
                >
                  Global (todos)
                </button>
                <button
                  type="button"
                  onClick={() => onChangeVoiceChannel('room')}
                  className={`rounded px-2 py-1 text-xs font-medium ${
                    voiceChannel === 'room'
                      ? 'bg-slate-900 text-white'
                      : 'border border-slate-300 bg-white text-slate-700'
                  }`}
                >
                  Solo sala
                </button>
              </>
            )}
          </div>
        </div>

        {/* Leader Controls: Listen to all players + 1-on-1 direct talk */}
        {isLeader && (
          <div className="space-y-2 border-t border-slate-200 pt-2">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 font-semibold text-indigo-800">
                <Crown className="h-3.5 w-3.5" />
                Líder de Proyecto
              </span>
              <button
                type="button"
                aria-pressed={listenMode === 'all'}
                onClick={() => onChangeListenMode(listenMode === 'all' ? 'default' : 'all')}
                className={`rounded px-2 py-1 text-xs font-semibold transition-colors ${
                  listenMode === 'all'
                    ? 'bg-indigo-600 text-white'
                    : 'border border-indigo-200 bg-white text-indigo-700 hover:bg-indigo-50'
                }`}
              >
                {listenMode === 'all' ? 'Escuchando a todos' : 'Escuchar a todos'}
              </button>
            </div>
            <div>
              <label htmlFor="leader-direct-select" className="mb-1 block font-medium text-slate-700">
                Hablar directo con:
              </label>
              <select
                id="leader-direct-select"
                value={directTargetClientId ?? ''}
                onChange={(e) => onChangeDirectTarget(e.target.value || null)}
                className="w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-800"
              >
                <option value="">Canal normal (proximidad / sala)</option>
                {remoteActors.map((a) => {
                  const p = a.playerId ? players.find((pl) => pl.id === a.playerId) : undefined;
                  const subtitle = p?.teamRole ?? (a.role === 'admin' ? 'Admin' : 'Facilitador');
                  return (
                    <option key={a.clientId} value={a.clientId}>
                      {a.displayName} ({subtitle})
                    </option>
                  );
                })}
              </select>
            </div>
          </div>
        )}

        {/* Admin Controls: Listen to all vs chosen participants + direct talk */}
        {senderRole === 'admin' && (
          <div className="space-y-2 border-t border-slate-200 pt-2">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 font-semibold text-slate-800">
                <ShieldCheck className="h-3.5 w-3.5 text-blue-600" />
                Escucha Admin:
              </span>
              <div className="flex gap-1">
                <button
                  type="button"
                  onClick={() => onChangeListenMode('all')}
                  className={`rounded px-2 py-1 text-xs font-semibold ${
                    listenMode !== 'selected'
                      ? 'bg-blue-600 text-white'
                      : 'border border-slate-300 bg-white text-slate-700'
                  }`}
                >
                  Escuchar a todos
                </button>
                <button
                  type="button"
                  onClick={() => onChangeListenMode('selected')}
                  className={`rounded px-2 py-1 text-xs font-semibold ${
                    listenMode === 'selected'
                      ? 'bg-slate-900 text-white'
                      : 'border border-slate-300 bg-white text-slate-700'
                  }`}
                >
                  Solo elegidos
                </button>
              </div>
            </div>

            {listenMode === 'selected' && (
              <div className="space-y-1 rounded border border-slate-200 bg-white p-2">
                {remoteActors.length === 0 ? (
                  <p className="text-slate-500">Sin otros participantes conectados.</p>
                ) : (
                  remoteActors.map((actor) => {
                    const checked = listenTargetClientIds.includes(actor.clientId);
                    return (
                      <label
                        key={actor.clientId}
                        className="flex cursor-pointer items-center justify-between gap-2 py-0.5 text-slate-800"
                      >
                        <span className="flex items-center gap-1.5 truncate">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => onToggleListenTarget(actor.clientId)}
                            className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600"
                          />
                          <span className="truncate font-medium">{actor.displayName}</span>
                        </span>
                        <span className="text-[11px] text-slate-500">
                          {actor.role === 'facilitator' ? 'Coach' : actor.teamRole || 'Jugador'}
                        </span>
                      </label>
                    );
                  })
                )}
              </div>
            )}

            <div>
              <label htmlFor="admin-direct-select" className="mb-1 block font-medium text-slate-700">
                Hablar directo con:
              </label>
              <select
                id="admin-direct-select"
                value={directTargetClientId ?? ''}
                onChange={(e) => onChangeDirectTarget(e.target.value || null)}
                className="w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-800"
              >
                <option value="">Todos (canal activo)</option>
                {remoteActors.map((a) => (
                  <option key={a.clientId} value={a.clientId}>
                    {a.displayName}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        {/* Live Proximity & Peer Audio Mix Status */}
        {peerMixes.length > 0 && (
          <div className="space-y-1 border-t border-slate-200 pt-2">
            <div className="font-medium text-slate-700">Audio en vivo ({peerMixes.length}):</div>
            <div className="max-h-24 space-y-1 overflow-y-auto">
              {peerMixes.map(({ peer, mix, linkedPlayer }) => {
                const peerStatus = peer.speaking
                  ? 'Hablando'
                  : peer.voiceEnabled
                    ? 'En vivo'
                    : 'Inactivo';
                return (
                  <div
                    key={peer.clientId}
                    data-testid="peer-audio-mix"
                    data-actor-client-id={peer.clientId}
                    data-speaking={String(!!peer.speaking)}
                    data-peer-name={peer.displayName}
                    data-hearable={String(mix.canHear)}
                    data-volume={String(mix.volume)}
                    data-reason={mix.reason}
                    className="flex items-center justify-between gap-2 rounded bg-white px-2 py-1 text-[11px]"
                  >
                    <span className="flex min-w-0 items-center gap-1.5 text-slate-800">
                      {mix.canHear ? (
                        <Volume2 className="h-3 w-3 shrink-0 text-emerald-600" />
                      ) : (
                        <VolumeX className="h-3 w-3 shrink-0 text-slate-400" />
                      )}
                      <span className="truncate font-medium">
                        {peer.displayName}
                        {linkedPlayer ? '' : peer.role === 'admin' ? ' (Admin)' : ' (Coach)'}
                      </span>
                      {peer.speaking && (
                        <Mic
                          data-testid="speaker-indicator"
                          aria-label="Hablando"
                          className="h-3 w-3 shrink-0 animate-pulse text-emerald-600"
                        />
                      )}
                      {mix.distanceMeters !== null && (
                        <span className="font-mono-tabular text-slate-400">
                          · {mix.distanceMeters}m
                        </span>
                      )}
                    </span>
                    <span className="flex shrink-0 items-center gap-1.5">
                      <span
                        className={`font-semibold ${
                          peer.speaking
                            ? 'text-emerald-700'
                            : peer.voiceEnabled
                              ? 'text-blue-700'
                              : 'text-slate-400'
                        }`}
                      >
                        {peerStatus}
                      </span>
                      <span
                        className={`font-mono-tabular font-semibold ${
                          mix.canHear ? 'text-emerald-700' : 'text-slate-400'
                        }`}
                      >
                        {describeMixStatus(mix.canHear, mix.volume, mix.reason)}
                      </span>
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {voiceActive && (
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
            <div
              className="h-full bg-emerald-500 transition-all duration-75"
              style={{ width: `${Math.max(4, micLevel)}%` }}
            />
          </div>
        )}
        {audioError && <p className="font-medium text-amber-800">{audioError}</p>}
      </div>

      {/* Room Text Channels */}
      <div className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1">
        {(['lobby', 'meeting', 'crisis', 'lounge', 'arena', 'global'] as const).map((ch) => {
          const active = channel === ch;
          const label = ch === 'global' ? 'Todas' : ROOM_METADATA[ch].shortLabel;
          return (
            <button
              key={ch}
              type="button"
              onClick={() => {
                setChannel(ch);
                if (ch !== 'global' && senderRole === 'player') onTeleportRoom(ch);
              }}
              className={`truncate rounded-md px-2 py-1.5 text-xs font-medium transition-colors ${
                active
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>

      <div className="text-xs text-slate-500">
        En esta sala:{' '}
        {roomSpeakers.length > 0
          ? roomSpeakers.map((p) => `${p.name}${p.voiceActive ? ' (Voz)' : ''}`).join(' · ')
          : 'Sala libre'}
      </div>

      <div className="flex-1 space-y-2 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50 p-3">
        {filtered.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-500">
            No hay mensajes en esta sala todavía.
          </p>
        ) : (
          filtered.map((m) => (
            <div
              key={m.id}
              className={`rounded-md border p-2.5 text-xs ${
                m.kind === 'intervention'
                  ? 'border-amber-300 bg-amber-50 text-slate-900'
                  : m.kind === 'celebration'
                    ? 'border-emerald-200 bg-emerald-50 text-slate-900'
                    : 'border-slate-200 bg-white text-slate-800'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-slate-900">{m.senderName}</span>
                <span className="text-slate-400">
                  {m.room === 'global' ? 'Global' : ROOM_METADATA[m.room].shortLabel}
                </span>
              </div>
              <p className="mt-1 leading-relaxed">{m.text}</p>
            </div>
          ))
        )}
      </div>

      <form onSubmit={handleSend} className="flex items-center gap-2">
        <label htmlFor="chat-message-input" className="sr-only">
          Mensaje para la sala
        </label>
        <input
          id="chat-message-input"
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={`Escribir como ${senderName}...`}
          className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
        />
        <button
          type="submit"
          aria-label="Enviar mensaje"
          className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700"
        >
          <Send className="h-3.5 w-3.5" />
          <span>Enviar</span>
        </button>
      </form>
    </div>
  );
}
