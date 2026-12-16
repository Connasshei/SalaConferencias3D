import { useState } from 'react';
import { CheckCircle2, Clock, Plus, ShieldAlert, X } from 'lucide-react';
import type { PlayerProfile, TaskItem, TeamRole } from '../shared/types';
import { TEAM_ROLES } from '../shared/roomRules';

interface TasksAndRolesPanelProps {
  tasks: TaskItem[];
  players: PlayerProfile[];
  currentPlayerId: string;
  onCreateTask: (payload: {
    title: string;
    description: string;
    assigneeId: string;
    assignedRole: TeamRole;
    priority: 'normal' | 'alta' | 'urgente';
    dueMinutes: number;
    creatorId: string;
  }) => Promise<void>;
  onUpdateTask: (
    taskId: string,
    patch: { status?: TaskItem['status']; assigneeId?: string; assignedRole?: TeamRole }
  ) => Promise<{ ok: boolean; error?: string }>;
}

export function TasksAndRolesPanel({
  tasks,
  players,
  currentPlayerId,
  onCreateTask,
  onUpdateTask,
}: TasksAndRolesPanelProps) {
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [assigneeId, setAssigneeId] = useState(players[0]?.id ?? '');
  const [assignedRole, setAssignedRole] = useState<TeamRole>('Líder de Proyecto');
  const [priority, setPriority] = useState<'normal' | 'alta' | 'urgente'>('alta');
  const [dueMinutes, setDueMinutes] = useState(10);
  const [formError, setFormError] = useState('');
  const [actionError, setActionError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setFormError('Escribe el título de la tarea.');
      return;
    }
    setFormError('');
    setSubmitting(true);
    try {
      await onCreateTask({
        title: title.trim(),
        description: '',
        assigneeId,
        assignedRole,
        priority,
        dueMinutes,
        creatorId: currentPlayerId,
      });
      setTitle('');
      setShowForm(false);
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusChange = async (taskId: string, status: TaskItem['status']) => {
    setActionError('');
    const res = await onUpdateTask(taskId, { status });
    if (!res.ok && res.error) {
      setActionError(res.error);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Tareas del equipo</h2>
          <p className="font-mono-tabular text-xs text-slate-500">
            {tasks.filter((t) => t.status === 'completada').length}/{tasks.length} completadas
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((s) => !s)}
          className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg bg-blue-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
        >
          {showForm ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
          <span>{showForm ? 'Cerrar' : 'Nueva tarea'}</span>
        </button>
      </div>

      {actionError && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs text-red-700"
        >
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

      {showForm && (
        <form onSubmit={handleSubmit} className="space-y-2.5 rounded-lg border border-slate-200 bg-slate-50 p-3">
          <div>
            <label htmlFor="task-title-input" className="block text-xs font-medium text-slate-700">
              Título
            </label>
            <input
              id="task-title-input"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ej. Coordinar validación con cliente"
              className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="task-assignee-select" className="block text-xs font-medium text-slate-700">
                Responsable
              </label>
              <select
                id="task-assignee-select"
                value={assigneeId}
                onChange={(e) => setAssigneeId(e.target.value)}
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
              <label htmlFor="task-role-select" className="block text-xs font-medium text-slate-700">
                Rol
              </label>
              <select
                id="task-role-select"
                value={assignedRole}
                onChange={(e) => setAssignedRole(e.target.value as TeamRole)}
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-900"
              >
                {TEAM_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="task-priority-select" className="block text-xs font-medium text-slate-700">
                Prioridad
              </label>
              <select
                id="task-priority-select"
                value={priority}
                onChange={(e) => setPriority(e.target.value as 'normal' | 'alta' | 'urgente')}
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-900"
              >
                <option value="normal">Normal</option>
                <option value="alta">Alta</option>
                <option value="urgente">Urgente</option>
              </select>
            </div>
            <div>
              <label htmlFor="task-due-input" className="block text-xs font-medium text-slate-700">
                Plazo (min)
              </label>
              <input
                id="task-due-input"
                type="number"
                min={2}
                max={60}
                value={dueMinutes}
                onChange={(e) => setDueMinutes(Number(e.target.value))}
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-900 tabular-nums"
              />
            </div>
          </div>

          {formError && <p className="text-xs font-medium text-red-600">{formError}</p>}

          <button
            type="submit"
            disabled={submitting}
            className="w-full whitespace-nowrap rounded-md bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
          >
            Asignar tarea
          </button>
        </form>
      )}

      <div className="space-y-2">
        {tasks.map((task) => {
          const assignee = players.find((p) => p.id === task.assigneeId);
          const isBlocked = task.status === 'bloqueada';
          const isDone = task.status === 'completada';

          return (
            <div
              key={task.id}
              className={`rounded-lg border p-2.5 ${
                isBlocked
                  ? 'border-red-300 bg-red-50/50'
                  : isDone
                    ? 'border-emerald-200 bg-emerald-50/40'
                    : 'border-slate-200 bg-white'
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-900">{task.title}</div>
                  <div className="mt-0.5 text-xs text-slate-500">
                    {assignee?.name ?? 'Sin asignar'} · {task.assignedRole} · {task.dueMinutes} min
                  </div>
                </div>
                <span
                  className={`shrink-0 text-xs font-semibold ${
                    isBlocked
                      ? 'text-red-700'
                      : isDone
                        ? 'text-emerald-700'
                        : 'text-amber-700'
                  }`}
                >
                  {isBlocked
                    ? 'Bloqueada'
                    : isDone
                      ? 'Lista'
                      : task.status === 'en_progreso'
                        ? 'En curso'
                        : 'Pendiente'}
                </span>
              </div>

              {!isDone && (
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  {task.status !== 'en_progreso' && (
                    <button
                      type="button"
                      onClick={() => handleStatusChange(task.id, 'en_progreso')}
                      className="inline-flex items-center gap-1 whitespace-nowrap rounded border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <Clock className="h-3 w-3" />
                      <span>Iniciar</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleStatusChange(task.id, 'completada')}
                    className="inline-flex items-center gap-1 whitespace-nowrap rounded bg-slate-900 px-2 py-1 text-xs font-medium text-white hover:bg-slate-800"
                  >
                    <CheckCircle2 className="h-3 w-3" />
                    <span>Completar</span>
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
