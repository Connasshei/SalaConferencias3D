import { useState } from 'react';
import type { ConnectedActor, PlayerProfile, Scenario, UserRole } from '../shared/types';
import { normalizeRoomCode } from '../shared/roomRules';

interface ConsentEntryModalProps {
  players: PlayerProfile[];
  connectedActors: ConnectedActor[];
  myClientId?: string;
  scenarios: Scenario[];
  activeScenarioId: string;
  activeRoomCode: string;
  activeRoomName?: string;
  onCreateRoom: (payload: {
    roomName: string;
    scenarioId: string;
    adminName: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  onValidateJoinRoom: (roomCode: string) => Promise<{ ok: boolean; error?: string }>;
  onCreateCustomPlayer: (name: string) => Promise<PlayerProfile | null>;
  onEnter: (
    role: UserRole,
    playerId: string,
    displayName: string,
    acceptConsent: boolean
  ) => void;
}

function getInitialEntryMode(): 'join' | 'create' {
  const param = new URLSearchParams(window.location.search).get('role');
  return param === 'admin' ? 'create' : 'join';
}

function getInitialRoomFromUrl(fallback: string): string {
  const param = new URLSearchParams(window.location.search).get('room');
  return normalizeRoomCode(param) || fallback;
}

export function ConsentEntryModal({
  players,
  connectedActors,
  myClientId = '',
  scenarios,
  activeScenarioId,
  activeRoomCode,
  activeRoomName,
  onCreateRoom,
  onValidateJoinRoom,
  onCreateCustomPlayer,
  onEnter,
}: ConsentEntryModalProps) {
  const [entryMode, setEntryMode] = useState<'join' | 'create'>(getInitialEntryMode);
  const [roomCodeInput, setRoomCodeInput] = useState(() => getInitialRoomFromUrl(activeRoomCode));
  const [selectedPlayerId, setSelectedPlayerId] = useState<string>('__new__');
  const [playerName, setPlayerName] = useState('');
  const [consentChecked, setConsentChecked] = useState(true);

  const [newRoomName, setNewRoomName] = useState('Sala de Simulación');
  const [newRoomScenarioId, setNewRoomScenarioId] = useState(activeScenarioId);
  const [adminName, setAdminName] = useState('Administrador Impulsa');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const activeScenario = scenarios.find((s) => s.id === activeScenarioId) ?? scenarios[0];

  const isPlayerTaken = (playerId: string) =>
    connectedActors.some((a) => a.playerId === playerId && a.clientId !== myClientId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (entryMode === 'create') {
      if (!newRoomName.trim()) {
        setError('Escribe un nombre para la sala.');
        return;
      }
      setSubmitting(true);
      const res = await onCreateRoom({
        roomName: newRoomName.trim(),
        scenarioId: newRoomScenarioId,
        adminName: adminName.trim() || 'Administrador Impulsa',
      });
      setSubmitting(false);
      if (!res.ok) {
        setError(res.error || 'No se pudo crear la sala.');
        return;
      }
      onEnter('admin', '', adminName.trim() || 'Administrador Impulsa', true);
      return;
    }

    if (!consentChecked) {
      setError('Acepta el aviso de evaluación transparente para continuar.');
      return;
    }

    if (selectedPlayerId !== '__new__') {
      const selected = players.find((p) => p.id === selectedPlayerId);
      if (!selected || isPlayerTaken(selected.id)) {
        setError('Ese participante ya está en uso por otro cliente conectado.');
        return;
      }
    }

    setSubmitting(true);
    const joinCheck = await onValidateJoinRoom(roomCodeInput);
    if (!joinCheck.ok) {
      setSubmitting(false);
      setError(joinCheck.error || 'Código de sala inválido.');
      return;
    }

    if (selectedPlayerId === '__new__') {
      if (!playerName.trim()) {
        setSubmitting(false);
        setError('Escribe tu nombre para unirte a la sala.');
        return;
      }
      const created = await onCreateCustomPlayer(playerName.trim());
      setSubmitting(false);
      if (!created) {
        setError('No se pudo registrar tu acceso. Intenta nuevamente.');
        return;
      }
      onEnter('player', created.id, created.name, consentChecked);
      return;
    }

    const target = players.find((p) => p.id === selectedPlayerId) ?? players[0];
    if (!target || isPlayerTaken(target.id)) {
      setSubmitting(false);
      setError('Ese participante ya está en uso por otro cliente conectado.');
      return;
    }
    setSubmitting(false);
    onEnter('player', target.id, target.name, consentChecked);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="impulsa-welcome-title"
        className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl"
      >
        <div className="mb-4 border-b border-slate-200 pb-3">
          <p className="text-xs font-semibold text-blue-700">Consultora Impulsa</p>
          <h1 id="impulsa-welcome-title" className="text-xl font-bold text-slate-900">
            Oficina Virtual Gamificada
          </h1>
          {activeScenario && (
            <p className="mt-0.5 text-xs text-slate-600">
              Sala activa: <strong className="font-mono-tabular text-slate-900">{activeRoomCode}</strong>
              {activeRoomName ? ` · ${activeRoomName}` : ''} · {activeScenario.title}
            </p>
          )}
        </div>

        {/* Strictly 2 options: Join existing room OR Create room as Administrator */}
        <div className="mb-4 grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => {
              setEntryMode('join');
              setError('');
            }}
            className={`rounded-md px-3 py-2 text-xs font-semibold transition-colors ${
              entryMode === 'join'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Unirme a una sala
          </button>
          <button
            type="button"
            onClick={() => {
              setEntryMode('create');
              setError('');
            }}
            className={`rounded-md px-3 py-2 text-xs font-semibold transition-colors ${
              entryMode === 'create'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Crear sala (Administrador)
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {entryMode === 'create' ? (
            <>
              <div>
                <label htmlFor="create-room-name" className="block text-xs font-medium text-slate-700">
                  Nombre de la sala
                </label>
                <input
                  id="create-room-name"
                  type="text"
                  value={newRoomName}
                  onChange={(e) => setNewRoomName(e.target.value)}
                  placeholder="Ej. Sesión NorteLogística"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                />
              </div>

              <div>
                <label htmlFor="create-room-scenario" className="block text-xs font-medium text-slate-700">
                  Escenario de simulación
                </label>
                <select
                  id="create-room-scenario"
                  value={newRoomScenarioId}
                  onChange={(e) => setNewRoomScenarioId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                >
                  {scenarios.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.title} ({s.complexity}, {s.durationMinutes} min)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="create-admin-name" className="block text-xs font-medium text-slate-700">
                  Tu nombre (Administrador)
                </label>
                <input
                  id="create-admin-name"
                  type="text"
                  value={adminName}
                  onChange={(e) => setAdminName(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                />
              </div>

              <p className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600">
                Se generará un código de invitación. Dentro de la sala de espera designarás los roles (Jugador o Facilitador) e iniciarás la partida.
              </p>
            </>
          ) : (
            <>
              <div>
                <label htmlFor="join-room-code" className="block text-xs font-medium text-slate-700">
                  Código de sala
                </label>
                <input
                  id="join-room-code"
                  type="text"
                  value={roomCodeInput}
                  onChange={(e) => setRoomCodeInput(e.target.value.toUpperCase())}
                  placeholder={activeRoomCode}
                  className="font-mono-tabular mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm uppercase text-slate-900"
                />
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <div>
                  <label htmlFor="entry-player-select" className="block text-xs font-medium text-slate-700">
                    Participante
                  </label>
                  <select
                    id="entry-player-select"
                    value={selectedPlayerId}
                    onChange={(e) => setSelectedPlayerId(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                  >
                    <option value="__new__">Nuevo participante</option>
                    {players.map((p) => {
                      const taken = isPlayerTaken(p.id);
                      return (
                        <option key={p.id} value={p.id} disabled={taken}>
                          {p.name}
                          {taken ? ' (en uso)' : ''}
                        </option>
                      );
                    })}
                  </select>
                </div>

                {selectedPlayerId === '__new__' && (
                  <div>
                    <label htmlFor="new-player-name" className="block text-xs font-medium text-slate-700">
                      Tu nombre
                    </label>
                    <input
                      id="new-player-name"
                      type="text"
                      value={playerName}
                      onChange={(e) => setPlayerName(e.target.value)}
                      placeholder="Ej. Carlos Navarro"
                      className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                    />
                  </div>
                )}
              </div>

              <p className="text-xs text-slate-500">
                Al ingresar a la sala de espera, el Administrador asignará tu rol en la simulación.
              </p>

              <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
                <input
                  type="checkbox"
                  checked={consentChecked}
                  onChange={(e) => setConsentChecked(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600"
                />
                <span>
                  Acepto participar sabiendo que se evalúan liderazgo, tareas, tiempos y colaboración para el reporte del coach.
                </span>
              </label>
            </>
          )}

          {error && (
            <p role="alert" className="text-xs font-medium text-red-600">
              {error}
            </p>
          )}

          <div className="flex justify-end pt-1">
            <button
              type="submit"
              disabled={submitting}
              data-start="true"
              className="whitespace-nowrap rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700 disabled:opacity-60"
            >
              {submitting
                ? 'Conectando...'
                : entryMode === 'create'
                  ? 'Crear sala y entrar'
                  : 'Entrar a la sala de espera'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
