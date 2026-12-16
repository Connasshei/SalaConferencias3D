import { useState } from 'react';
import { AlertTriangle, CheckCircle2, ShieldCheck } from 'lucide-react';
import type { ConflictEvent, TaskItem } from '../shared/types';
import { computeDelayMetrics } from '../shared/leadershipEngine';

interface ConflictsAndDelayPanelProps {
  conflicts: ConflictEvent[];
  tasks: TaskItem[];
  currentPlayerId: string;
  onResolveConflict: (
    conflictId: string,
    playerId: string,
    optionId: string,
    notes?: string
  ) => Promise<{ ok: boolean; summary?: string; error?: string }>;
}

export function ConflictsAndDelayPanel({
  conflicts,
  tasks,
  currentPlayerId,
  onResolveConflict,
}: ConflictsAndDelayPanelProps) {
  const [selectedOptions, setSelectedOptions] = useState<Record<string, string>>({});
  const [notesByConflict, setNotesByConflict] = useState<Record<string, string>>({});
  const [feedbackBanner, setFeedbackBanner] = useState<string>('');

  const delayMetrics = computeDelayMetrics(tasks, conflicts);

  const handleResolve = async (conflict: ConflictEvent) => {
    const chosen = selectedOptions[conflict.id] || conflict.resolutionOptions[0]?.id;
    if (!chosen) return;
    const res = await onResolveConflict(
      conflict.id,
      currentPlayerId,
      chosen,
      notesByConflict[conflict.id]
    );
    if (res.summary) {
      setFeedbackBanner(res.summary);
    } else if (res.error) {
      setFeedbackBanner(res.error);
    }
  };

  return (
    <div className="space-y-5">
      <div className="border-b border-slate-200 pb-3">
        <h2 className="text-base font-semibold text-slate-900">Conflictos y prevención de retrasos</h2>
        <p className="text-xs text-slate-500">
          Resuelve bloqueos inter-área para evitar demoras en la entrega.
        </p>
      </div>

      {/* Prevención de retrasos */}
      <div
        className={`rounded-lg border p-3.5 ${
          delayMetrics.riskLevel === 'critico'
            ? 'border-red-300 bg-red-50'
            : delayMetrics.riskLevel === 'precaucion'
              ? 'border-amber-300 bg-amber-50'
              : 'border-emerald-200 bg-emerald-50'
        }`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
            {delayMetrics.riskLevel === 'nominal' ? (
              <ShieldCheck className="h-4 w-4 text-emerald-700" />
            ) : (
              <AlertTriangle
                className={`h-4 w-4 ${
                  delayMetrics.riskLevel === 'critico' ? 'text-red-700' : 'text-amber-700'
                }`}
              />
            )}
            <span>Radar de retrasos: {delayMetrics.riskLevel.toUpperCase()}</span>
          </div>
          <span className="font-mono-tabular text-xs font-semibold text-slate-800">
            -{delayMetrics.preventedDelayMinutes} min ahorrados
          </span>
        </div>
        <p className="mt-1.5 text-xs text-slate-700">{delayMetrics.alertMessage}</p>
        <div className="mt-2.5 grid grid-cols-3 gap-2 border-t border-slate-200/80 pt-2 text-xs">
          <div>
            <div className="text-slate-500">Bloqueos</div>
            <div className="font-mono-tabular font-semibold text-slate-900">
              {delayMetrics.activeBlockers}
            </div>
          </div>
          <div>
            <div className="text-slate-500">Tareas frenadas</div>
            <div className="font-mono-tabular font-semibold text-slate-900">
              {delayMetrics.blockedTasksCount}
            </div>
          </div>
          <div>
            <div className="text-slate-500">Retraso acumulado</div>
            <div className="font-mono-tabular font-semibold text-slate-900">
              {delayMetrics.totalDelayMinutes} min
            </div>
          </div>
        </div>
      </div>

      {feedbackBanner && (
        <div className="rounded-lg border border-blue-200 bg-blue-50 p-3 text-xs font-medium text-blue-900">
          {feedbackBanner}
        </div>
      )}

      <div className="space-y-3">
        {conflicts.map((conflict) => {
          const isResolved = conflict.status === 'resuelto';
          const selectedOpt =
            selectedOptions[conflict.id] || conflict.resolutionOptions[0]?.id || '';

          return (
            <div key={conflict.id} className="rounded-lg border border-slate-200 bg-white p-3.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-sm font-semibold text-slate-900">{conflict.title}</div>
                  <div className="mt-0.5 text-xs text-slate-500">
                    Complejidad {conflict.complexity} · Impacto {conflict.delayMinutesAccrued} min
                  </div>
                </div>
                <span
                  className={`shrink-0 text-xs font-semibold ${
                    isResolved ? 'text-emerald-700' : 'text-red-700'
                  }`}
                >
                  {isResolved ? 'Resuelto' : 'Activo'}
                </span>
              </div>

              <p className="mt-2 text-xs leading-relaxed text-slate-700">{conflict.description}</p>

              {isResolved ? (
                <div className="mt-2.5 flex items-center gap-1.5 text-xs text-emerald-800">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                  <span>{conflict.resolutionNotes || 'Conflicto cerrado por el equipo.'}</span>
                </div>
              ) : (
                <div className="mt-3 space-y-2 border-t border-slate-100 pt-2.5">
                  <div className="text-xs font-medium text-slate-800">Elige una estrategia de resolución</div>
                  <div className="space-y-1.5">
                    {conflict.resolutionOptions.map((opt) => (
                      <label
                        key={opt.id}
                        className="flex cursor-pointer items-start gap-2 rounded border border-slate-200 p-2 text-xs hover:bg-slate-50"
                      >
                        <input
                          type="radio"
                          name={`conflict-${conflict.id}`}
                          value={opt.id}
                          checked={selectedOpt === opt.id}
                          onChange={() =>
                            setSelectedOptions((prev) => ({ ...prev, [conflict.id]: opt.id }))
                          }
                          className="mt-0.5"
                        />
                        <span>
                          <span className="font-medium text-slate-900">{opt.label}</span>
                          <span className="block text-slate-500">Enfoque {opt.style}</span>
                        </span>
                      </label>
                    ))}
                  </div>
                  <input
                    type="text"
                    value={notesByConflict[conflict.id] || ''}
                    onChange={(e) =>
                      setNotesByConflict((prev) => ({ ...prev, [conflict.id]: e.target.value }))
                    }
                    placeholder="Acuerdo breve del equipo (opcional)"
                    className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900"
                  />
                  <button
                    type="button"
                    onClick={() => handleResolve(conflict)}
                    className="w-full whitespace-nowrap rounded-md bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                  >
                    Ejecutar resolución
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
