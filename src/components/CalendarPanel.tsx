import { useState } from 'react';
import { Bell, CalendarDays, Check, Plus, X } from 'lucide-react';
import type { CalendarActivity, PlayerProfile } from '../shared/types';

interface CalendarPanelProps {
  activities: CalendarActivity[];
  players: PlayerProfile[];
  onAddActivity: (payload: {
    title: string;
    type: CalendarActivity['type'];
    scheduledFor: string;
    responsibleId: string;
    reminderMinutesBefore: number;
  }) => Promise<void>;
  onUpdateStatus: (id: string, status: CalendarActivity['status']) => Promise<void>;
}

export function CalendarPanel({
  activities,
  players,
  onAddActivity,
  onUpdateStatus,
}: CalendarPanelProps) {
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState('');
  const [type, setType] = useState<CalendarActivity['type']>('tarea');
  const [scheduledFor, setScheduledFor] = useState('2026-12-15T18:00');
  const [responsibleId, setResponsibleId] = useState(players[0]?.id ?? '');
  const [reminderMinutesBefore, setReminderMinutesBefore] = useState(10);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Ingresa el nombre de la actividad.');
      return;
    }
    setError('');
    await onAddActivity({
      title: title.trim(),
      type,
      scheduledFor,
      responsibleId,
      reminderMinutesBefore,
    });
    setTitle('');
    setShowForm(false);
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-3">
        <div className="flex items-center gap-2">
          <CalendarDays className="h-4 w-4 text-blue-600" />
          <h2 className="text-base font-semibold text-slate-900">Calendario</h2>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((s) => !s)}
          className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg bg-blue-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
        >
          {showForm ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
          <span>{showForm ? 'Cerrar' : 'Agendar'}</span>
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="space-y-2.5 rounded-lg border border-slate-200 bg-slate-50 p-3">
          <div>
            <label htmlFor="cal-title-input" className="block text-xs font-medium text-slate-700">
              Actividad
            </label>
            <input
              id="cal-title-input"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ej. Retroalimentación de cierre"
              className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="cal-type-select" className="block text-xs font-medium text-slate-700">
                Tipo
              </label>
              <select
                id="cal-type-select"
                value={type}
                onChange={(e) => setType(e.target.value as CalendarActivity['type'])}
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-900"
              >
                <option value="tarea">Tarea</option>
                <option value="simulacion">Simulación</option>
                <option value="minijuego">Minijuego</option>
                <option value="convivencia">Convivencia</option>
              </select>
            </div>
            <div>
              <label htmlFor="cal-resp-select" className="block text-xs font-medium text-slate-700">
                Responsable
              </label>
              <select
                id="cal-resp-select"
                value={responsibleId}
                onChange={(e) => setResponsibleId(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-900"
              >
                {players.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label htmlFor="cal-date-input" className="block text-xs font-medium text-slate-700">
                Fecha y hora
              </label>
              <input
                id="cal-date-input"
                type="datetime-local"
                value={scheduledFor}
                onChange={(e) => setScheduledFor(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-900"
              />
            </div>
            <div>
              <label htmlFor="cal-rem-input" className="block text-xs font-medium text-slate-700">
                Aviso (min)
              </label>
              <input
                id="cal-rem-input"
                type="number"
                min={0}
                max={120}
                value={reminderMinutesBefore}
                onChange={(e) => setReminderMinutesBefore(Number(e.target.value))}
                className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-900 tabular-nums"
              />
            </div>
          </div>
          {error && <p className="text-xs font-medium text-red-600">{error}</p>}
          <button
            type="submit"
            className="w-full whitespace-nowrap rounded-md bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
          >
            Guardar actividad
          </button>
        </form>
      )}

      <div className="space-y-2">
        {activities.map((act) => (
          <div key={act.id} className="rounded-lg border border-slate-200 bg-white p-2.5 text-xs">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="font-semibold text-slate-900">{act.title}</div>
                <div className="mt-0.5 text-slate-500">
                  {act.type} · {act.responsibleName} · {act.scheduledFor.replace('T', ' ')}
                </div>
              </div>
              <span className="shrink-0 font-medium text-slate-700">
                {act.status === 'completada'
                  ? 'Hecha'
                  : act.status === 'en_curso'
                    ? 'En curso'
                    : 'Pendiente'}
              </span>
            </div>
            <div className="mt-2 flex items-center justify-between">
              <span className="inline-flex items-center gap-1 text-slate-500">
                <Bell className="h-3 w-3" />
                <span>{act.reminderMinutesBefore} min antes</span>
              </span>
              {act.status !== 'completada' && (
                <button
                  type="button"
                  onClick={() => onUpdateStatus(act.id, 'completada')}
                  className="inline-flex items-center gap-1 whitespace-nowrap rounded border border-slate-300 px-2 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Check className="h-3 w-3" />
                  <span>Marcar hecha</span>
                </button>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
