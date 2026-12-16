import { useState } from 'react';
import { Coffee, Gamepad2, PartyPopper, Play } from 'lucide-react';
import type { ConvivenciaEvent, MinigameState, PlayerProfile } from '../shared/types';

interface MinigameAndConvivenciaPanelProps {
  minigame: MinigameState;
  convivencia: ConvivenciaEvent[];
  players: PlayerProfile[];
  currentPlayerId: string;
  onStartMinigame: () => Promise<void>;
  onClaimNode: (nodeId: string, playerId: string) => Promise<void>;
  onTriggerConvivencia: (
    title: string,
    category: ConvivenciaEvent['category'],
    initiatorId: string
  ) => Promise<void>;
}

export function MinigameAndConvivenciaPanel({
  minigame,
  convivencia,
  players,
  currentPlayerId,
  onStartMinigame,
  onClaimNode,
  onTriggerConvivencia,
}: MinigameAndConvivenciaPanelProps) {
  const [subTab, setSubTab] = useState<'minigame' | 'convivencia'>('minigame');
  const [customSocialTitle, setCustomSocialTitle] = useState('');

  const currentSum = minigame.nodes.reduce((sum, n) => (n.claimedBy ? sum + n.value : sum), 0);

  const handleCustomSocial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customSocialTitle.trim()) return;
    await onTriggerConvivencia(customSocialTitle.trim(), 'rompehielos', currentPlayerId);
    setCustomSocialTitle('');
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1">
        <button
          type="button"
          onClick={() => setSubTab('minigame')}
          className={`inline-flex items-center justify-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold ${
            subTab === 'minigame'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Gamepad2 className="h-3.5 w-3.5" />
          <span>Minijuego</span>
        </button>
        <button
          type="button"
          onClick={() => setSubTab('convivencia')}
          className={`inline-flex items-center justify-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-semibold ${
            subTab === 'convivencia'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <Coffee className="h-3.5 w-3.5" />
          <span>Convivencia</span>
        </button>
      </div>

      {subTab === 'minigame' ? (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900">Puente cooperativo</h2>
            <span className="font-mono-tabular text-xs font-semibold text-slate-700">
              Ronda {minigame.round} · {minigame.timeLeftSeconds}s
            </span>
          </div>
          <p className="text-xs text-slate-600">
            Coordinen nodos para sumar exactamente{' '}
            <strong className="font-mono-tabular text-slate-900">{minigame.targetSum}</strong> puntos.
          </p>

          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-600">
                Suma:{' '}
                <strong className="font-mono-tabular text-slate-900">
                  {currentSum} / {minigame.targetSum}
                </strong>
              </span>
              <span className="font-mono-tabular font-semibold text-blue-700">
                {minigame.teamScore} pts · {minigame.roundsWon} ganadas
              </span>
            </div>

            <div className="mt-2.5 grid grid-cols-2 gap-2">
              {minigame.nodes.map((node) => {
                const owner = players.find((p) => p.id === node.claimedBy);
                const mine = node.claimedBy === currentPlayerId;
                return (
                  <button
                    key={node.id}
                    type="button"
                    disabled={!minigame.active}
                    onClick={() => onClaimNode(node.id, currentPlayerId)}
                    className={`rounded-lg border p-2.5 text-left transition-colors ${
                      mine
                        ? 'border-blue-600 bg-blue-50 text-slate-900'
                        : owner
                          ? 'border-emerald-300 bg-emerald-50 text-slate-900'
                          : 'border-slate-200 bg-white text-slate-800 hover:bg-slate-50'
                    } disabled:opacity-60`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold">{node.label}</span>
                      <span className="font-mono-tabular text-sm font-bold text-blue-700">
                        +{node.value}
                      </span>
                    </div>
                    <div className="mt-1 text-xs text-slate-500">
                      {owner ? owner.name : 'Disponible'}
                    </div>
                  </button>
                );
              })}
            </div>

            {minigame.lastOutcome && (
              <p className="mt-2.5 text-xs font-medium text-slate-700">{minigame.lastOutcome}</p>
            )}

            {!minigame.active && (
              <button
                type="button"
                onClick={onStartMinigame}
                className="mt-3 inline-flex w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-md bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700"
              >
                <Play className="h-3.5 w-3.5" />
                <span>Nueva ronda</span>
              </button>
            )}
          </div>
        </section>
      ) : (
        <section className="space-y-3">
          <p className="text-xs text-slate-600">
            Pausas activas, celebraciones y dinámicas sociales para reducir el estrés del equipo.
          </p>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() =>
                onTriggerConvivencia('Pausa activa de respiración y café', 'pausa_activa', currentPlayerId)
              }
              className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
            >
              <Coffee className="h-3.5 w-3.5 text-emerald-700" />
              <span>Pausa activa</span>
            </button>
            <button
              type="button"
              onClick={() =>
                onTriggerConvivencia('Celebración de hito completado', 'celebracion', currentPlayerId)
              }
              className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              <PartyPopper className="h-3.5 w-3.5" />
              <span>Celebrar hito</span>
            </button>
          </div>

          <form onSubmit={handleCustomSocial} className="flex gap-2">
            <label htmlFor="convivencia-custom-input" className="sr-only">
              Nueva dinámica de integración
            </label>
            <input
              id="convivencia-custom-input"
              type="text"
              value={customSocialTitle}
              onChange={(e) => setCustomSocialTitle(e.target.value)}
              placeholder="Proponer dinámica..."
              className="min-w-0 flex-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
            />
            <button
              type="submit"
              className="whitespace-nowrap rounded-md bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
            >
              Convocar
            </button>
          </form>

          <div className="space-y-2">
            {convivencia.slice(0, 5).map((ev) => (
              <div key={ev.id} className="rounded-md border border-slate-200 bg-white p-2.5 text-xs">
                <div className="font-semibold text-slate-900">{ev.title}</div>
                <div className="mt-0.5 text-slate-500">
                  {ev.initiatorName} · {ev.participantsCount} participantes
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
