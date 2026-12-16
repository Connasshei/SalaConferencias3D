import { Download } from 'lucide-react';
import type {
  CoachFeedback,
  ConflictEvent,
  PlayerProfile,
  SimulationSession,
  TaskItem,
} from '../shared/types';
import { computeDelayMetrics, rankPotentialLeaders } from '../shared/leadershipEngine';

interface AnalyticsReportsViewProps {
  session: SimulationSession;
  players: PlayerProfile[];
  tasks: TaskItem[];
  conflicts: ConflictEvent[];
  feedback: CoachFeedback[];
}

export function AnalyticsReportsView({
  session,
  players,
  tasks,
  conflicts,
  feedback,
}: AnalyticsReportsViewProps) {
  const ranking = rankPotentialLeaders(players, tasks, conflicts, session.stressIndex);
  const delayMetrics = computeDelayMetrics(tasks, conflicts);

  const completedTasks = tasks.filter((t) => t.status === 'completada').length;
  const resolvedConflicts = conflicts.filter((c) => c.status === 'resuelto').length;

  const handleExport = async () => {
    const res = await fetch('/api/reports/export');
    const data = await res.json();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `impulsa-reporte-${session.id}.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-6 py-6">
      <div className="flex flex-col justify-between gap-3 border-b border-slate-200 pb-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold text-blue-700">Analítica y reportes</p>
          <h1 className="text-xl font-bold text-slate-900">
            Detección de líderes y prevención de retrasos
          </h1>
        </div>
        <button
          type="button"
          onClick={handleExport}
          className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
        >
          <Download className="h-3.5 w-3.5" />
          <span>Exportar reporte</span>
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Tareas completadas</div>
          <div className="font-mono-tabular mt-1 text-2xl font-bold text-slate-900">
            {completedTasks} / {tasks.length}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Conflictos resueltos</div>
          <div className="font-mono-tabular mt-1 text-2xl font-bold text-slate-900">
            {resolvedConflicts} / {conflicts.length}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Retraso evitado</div>
          <div className="font-mono-tabular mt-1 text-2xl font-bold text-emerald-700">
            {delayMetrics.preventedDelayMinutes} min
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="text-xs text-slate-500">Índice de estrés activo</div>
          <div className="font-mono-tabular mt-1 text-2xl font-bold text-slate-900">
            {session.stressIndex}%
          </div>
        </div>
      </div>

      {/* Ranking de posibles líderes */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-5 py-4">
          <h2 className="text-base font-semibold text-slate-900">Ranking de posibles líderes</h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Comparativa entre evaluación automática de la simulación y valoración manual de la consultora.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-3 font-semibold">Pos.</th>
                <th className="px-4 py-3 font-semibold">Colaborador</th>
                <th className="px-4 py-3 text-right font-semibold">Objetivos</th>
                <th className="px-4 py-3 text-right font-semibold">Velocidad</th>
                <th className="px-4 py-3 text-right font-semibold">Bajo estrés</th>
                <th className="px-4 py-3 text-right font-semibold">Conflictos</th>
                <th className="px-4 py-3 text-right font-semibold">Cooperación</th>
                <th className="px-4 py-3 text-right font-semibold">Índice Líder</th>
                <th className="px-4 py-3 text-right font-semibold">Coach (Delta)</th>
                <th className="px-4 py-3 font-semibold">Auditoría de sesgo</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {ranking.map((row, idx) => (
                <tr key={row.playerId} className="hover:bg-slate-50">
                  <td className="font-mono-tabular px-4 py-3 font-semibold text-slate-700">
                    #{idx + 1}
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900">{row.playerName}</div>
                    <div className="text-slate-500">
                      {row.teamRole} · {row.tier}
                    </div>
                  </td>
                  <td className="font-mono-tabular px-4 py-3 text-right">{row.goalAchievementScore}</td>
                  <td className="font-mono-tabular px-4 py-3 text-right">{row.responseSpeedScore}</td>
                  <td className="font-mono-tabular px-4 py-3 text-right">{row.stressResilienceScore}</td>
                  <td className="font-mono-tabular px-4 py-3 text-right">{row.conflictResolutionScore}</td>
                  <td className="font-mono-tabular px-4 py-3 text-right">{row.collaborationScore}</td>
                  <td className="font-mono-tabular px-4 py-3 text-right font-bold text-blue-700">
                    {row.overallLeadershipIndex}
                  </td>
                  <td className="font-mono-tabular px-4 py-3 text-right text-slate-700">
                    {typeof row.coachRating === 'number'
                      ? `${row.coachRating} (${row.alignmentDelta! >= 0 ? '+' : ''}${row.alignmentDelta})`
                      : 'Pendiente'}
                  </td>
                  <td className="px-4 py-3 text-slate-600">{row.biasAuditNote}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Retroalimentación y prevención */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-base font-semibold text-slate-900">Impacto de bloqueos por conflicto</h2>
          <p className="mt-1 text-xs text-slate-500">{delayMetrics.alertMessage}</p>
          <div className="mt-4 space-y-2.5">
            {conflicts.map((c) => (
              <div key={c.id} className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
                <div className="flex items-center justify-between font-semibold text-slate-900">
                  <span>{c.title}</span>
                  <span className={c.status === 'resuelto' ? 'text-emerald-700' : 'text-red-700'}>
                    {c.status === 'resuelto' ? 'Resuelto' : 'Bloqueo activo'}
                  </span>
                </div>
                <div className="mt-1 text-slate-600">
                  Complejidad {c.complexity} · Demora asociada: {c.delayMinutesAccrued} min
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-5">
          <h2 className="text-base font-semibold text-slate-900">Registro de retroalimentación del coach</h2>
          <div className="mt-4 space-y-2.5">
            {feedback.length === 0 ? (
              <p className="text-xs text-slate-500">Sin notas de coaching registradas aún.</p>
            ) : (
              feedback.map((f) => (
                <div key={f.id} className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
                  <div className="flex items-center justify-between font-semibold text-slate-900">
                    <span>
                      {f.playerName} · {f.competency}
                    </span>
                    <span className="font-mono-tabular text-blue-700">{f.rating}/100</span>
                  </div>
                  <p className="mt-1 text-slate-700">{f.note}</p>
                  <div className="mt-1 text-slate-400">Coach: {f.coachName}</div>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
