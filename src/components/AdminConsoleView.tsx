import { useState } from 'react';
import { Building2, Layers, Play, Plus, Users, X } from 'lucide-react';
import type {
  Company,
  ComplexityLevel,
  Scenario,
  SimulationSession,
  Team,
} from '../shared/types';

interface AdminConsoleViewProps {
  companies: Company[];
  teams: Team[];
  scenarios: Scenario[];
  activeSession: SimulationSession;
  onCreateCompany: (name: string, industry: string, maxConcurrentPlayers: number) => Promise<void>;
  onCreateTeam: (companyId: string, name: string, department: string) => Promise<void>;
  onCreateScenario: (payload: {
    title: string;
    description: string;
    complexity: ComplexityLevel;
    durationMinutes: number;
    stressLevel: number;
    objectives: string[];
  }) => Promise<void>;
  onStartSession: (
    companyId: string,
    teamId: string,
    scenarioId: string,
    toWaitingRoom?: boolean
  ) => Promise<void>;
}

export function AdminConsoleView({
  companies,
  teams,
  scenarios,
  activeSession,
  onCreateCompany,
  onCreateTeam,
  onCreateScenario,
  onStartSession,
}: AdminConsoleViewProps) {
  const [adminTab, setAdminTab] = useState<'scenarios' | 'companies' | 'teams'>('scenarios');
  const [showNewScenario, setShowNewScenario] = useState(false);
  const [showNewCompany, setShowNewCompany] = useState(false);
  const [showNewTeam, setShowNewTeam] = useState(false);

  const [compName, setCompName] = useState('');
  const [compIndustry, setCompIndustry] = useState('');
  const [compCapacity, setCompCapacity] = useState(20);
  const [compError, setCompError] = useState('');

  const [teamCompanyId, setTeamCompanyId] = useState(companies[0]?.id ?? '');
  const [teamName, setTeamName] = useState('');
  const [teamDept, setTeamDept] = useState('');
  const [teamError, setTeamError] = useState('');

  const [scenTitle, setScenTitle] = useState('');
  const [scenDesc, setScenDesc] = useState('');
  const [scenComp, setScenComp] = useState<ComplexityLevel>('media');
  const [scenDuration, setScenDuration] = useState(20);
  const [scenStress, setScenStress] = useState(60);
  const [scenObj, setScenObj] = useState('');
  const [scenError, setScenError] = useState('');

  const [launchCompId, setLaunchCompId] = useState(activeSession.companyId);
  const [launchTeamId, setLaunchTeamId] = useState(activeSession.teamId);
  const [launchScenId, setLaunchScenId] = useState(activeSession.scenarioId);

  const handleAddCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!compName.trim() || !compIndustry.trim()) {
      setCompError('Ingresa nombre e industria.');
      return;
    }
    setCompError('');
    await onCreateCompany(compName.trim(), compIndustry.trim(), compCapacity);
    setCompName('');
    setCompIndustry('');
    setShowNewCompany(false);
  };

  const handleAddTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!teamName.trim() || !teamDept.trim()) {
      setTeamError('Ingresa nombre y departamento.');
      return;
    }
    setTeamError('');
    await onCreateTeam(teamCompanyId || companies[0]?.id, teamName.trim(), teamDept.trim());
    setTeamName('');
    setTeamDept('');
    setShowNewTeam(false);
  };

  const handleAddScenario = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!scenTitle.trim() || !scenDesc.trim()) {
      setScenError('Ingresa título y descripción.');
      return;
    }
    setScenError('');
    await onCreateScenario({
      title: scenTitle.trim(),
      description: scenDesc.trim(),
      complexity: scenComp,
      durationMinutes: scenDuration,
      stressLevel: scenStress,
      objectives: scenObj
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
    });
    setScenTitle('');
    setScenDesc('');
    setScenObj('');
    setShowNewScenario(false);
  };

  const filteredTeams = teams.filter((t) => t.companyId === launchCompId);

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-6 py-6">
      <div className="flex flex-col justify-between gap-3 border-b border-slate-200 pb-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-semibold text-blue-700">Administrador de la consultora</p>
          <h1 className="text-xl font-bold text-slate-900">Gestión de sesión, empresas y escenarios</h1>
        </div>
        <div className="font-mono-tabular text-xs font-semibold text-slate-600">
          Sala activa: {activeSession.roomCode || 'IMP-101'}
        </div>
      </div>

      {/* Compact Session Launcher */}
      <section className="rounded-xl border border-slate-200 bg-white p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
          <div>
            <label htmlFor="launch-company" className="block text-xs font-medium text-slate-700">
              Empresa
            </label>
            <select
              id="launch-company"
              value={launchCompId}
              onChange={(e) => {
                setLaunchCompId(e.target.value);
                const firstTeam = teams.find((t) => t.companyId === e.target.value);
                if (firstTeam) setLaunchTeamId(firstTeam.id);
              }}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900"
            >
              {companies.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="launch-team" className="block text-xs font-medium text-slate-700">
              Equipo
            </label>
            <select
              id="launch-team"
              value={launchTeamId}
              onChange={(e) => setLaunchTeamId(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900"
            >
              {(filteredTeams.length > 0 ? filteredTeams : teams).map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="launch-scenario" className="block text-xs font-medium text-slate-700">
              Escenario
            </label>
            <select
              id="launch-scenario"
              value={launchScenId}
              onChange={(e) => setLaunchScenId(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs text-slate-900"
            >
              {scenarios.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.title} ({s.complexity})
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-end gap-2">
            <button
              type="button"
              onClick={() => onStartSession(launchCompId, launchTeamId, launchScenId, true)}
              className="inline-flex flex-1 items-center justify-center whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
            >
              Sala espera
            </button>
            <button
              type="button"
              onClick={() => onStartSession(launchCompId, launchTeamId, launchScenId, false)}
              className="inline-flex flex-1 items-center justify-center gap-1 whitespace-nowrap rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700"
            >
              <Play className="h-3.5 w-3.5" />
              <span>Iniciar vivo</span>
            </button>
          </div>
        </div>
      </section>

      {/* Clean 3-Tab Catalog Workspace */}
      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
          <div className="flex gap-1 rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setAdminTab('scenarios')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold ${
                adminTab === 'scenarios' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              <Layers className="h-3.5 w-3.5" />
              <span>Escenarios ({scenarios.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setAdminTab('companies')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold ${
                adminTab === 'companies' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              <Building2 className="h-3.5 w-3.5" />
              <span>Empresas ({companies.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setAdminTab('teams')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold ${
                adminTab === 'teams' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              <span>Equipos ({teams.length})</span>
            </button>
          </div>

          {adminTab === 'scenarios' && (
            <button
              type="button"
              onClick={() => setShowNewScenario((s) => !s)}
              className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
            >
              {showNewScenario ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
              <span>{showNewScenario ? 'Cancelar' : 'Nuevo escenario'}</span>
            </button>
          )}
          {adminTab === 'companies' && (
            <button
              type="button"
              onClick={() => setShowNewCompany((s) => !s)}
              className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
            >
              {showNewCompany ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
              <span>{showNewCompany ? 'Cancelar' : 'Nueva empresa'}</span>
            </button>
          )}
          {adminTab === 'teams' && (
            <button
              type="button"
              onClick={() => setShowNewTeam((s) => !s)}
              className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
            >
              {showNewTeam ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
              <span>{showNewTeam ? 'Cancelar' : 'Nuevo equipo'}</span>
            </button>
          )}
        </div>

        <div className="mt-4">
          {adminTab === 'scenarios' && (
            <div className="space-y-4">
              {showNewScenario && (
                <form onSubmit={handleAddScenario} className="space-y-2.5 rounded-lg border border-slate-200 bg-slate-50 p-4">
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <input
                      type="text"
                      aria-label="Título del escenario"
                      value={scenTitle}
                      onChange={(e) => setScenTitle(e.target.value)}
                      placeholder="Título del escenario"
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                    />
                    <div className="grid grid-cols-3 gap-2">
                      <select
                        aria-label="Complejidad"
                        value={scenComp}
                        onChange={(e) => setScenComp(e.target.value as ComplexityLevel)}
                        className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs"
                      >
                        <option value="baja">Baja</option>
                        <option value="media">Media</option>
                        <option value="alta">Alta</option>
                        <option value="critica">Crítica</option>
                      </select>
                      <input
                        type="number"
                        aria-label="Minutos"
                        min={5}
                        max={90}
                        value={scenDuration}
                        onChange={(e) => setScenDuration(Number(e.target.value))}
                        className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs tabular-nums"
                      />
                      <input
                        type="number"
                        aria-label="Estrés base %"
                        min={10}
                        max={100}
                        value={scenStress}
                        onChange={(e) => setScenStress(Number(e.target.value))}
                        className="rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-xs tabular-nums"
                      />
                    </div>
                  </div>
                  <textarea
                    rows={2}
                    aria-label="Descripción del escenario"
                    value={scenDesc}
                    onChange={(e) => setScenDesc(e.target.value)}
                    placeholder="Situación laboral con tiempos cortos..."
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                  />
                  <input
                    type="text"
                    aria-label="Objetivos"
                    value={scenObj}
                    onChange={(e) => setScenObj(e.target.value)}
                    placeholder="Objetivo principal del equipo"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                  />
                  {scenError && <p className="text-xs text-red-600">{scenError}</p>}
                  <button
                    type="submit"
                    className="rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700"
                  >
                    Guardar escenario
                  </button>
                </form>
              )}

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {scenarios.map((s) => (
                  <div key={s.id} className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs">
                    <div className="font-semibold text-slate-900">{s.title}</div>
                    <p className="mt-1 text-slate-600">{s.description}</p>
                    <div className="mt-2 font-medium text-slate-500">
                      Complejidad {s.complexity} · {s.durationMinutes} min · Estrés {s.stressLevel}%
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {adminTab === 'companies' && (
            <div className="space-y-4">
              {showNewCompany && (
                <form onSubmit={handleAddCompany} className="grid grid-cols-1 gap-2.5 rounded-lg border border-slate-200 bg-slate-50 p-4 sm:grid-cols-4">
                  <input
                    type="text"
                    aria-label="Nombre de empresa"
                    value={compName}
                    onChange={(e) => setCompName(e.target.value)}
                    placeholder="Nombre de la empresa"
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                  />
                  <input
                    type="text"
                    aria-label="Industria"
                    value={compIndustry}
                    onChange={(e) => setCompIndustry(e.target.value)}
                    placeholder="Industria"
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                  />
                  <input
                    type="number"
                    aria-label="Capacidad máxima"
                    min={4}
                    max={100}
                    value={compCapacity}
                    onChange={(e) => setCompCapacity(Number(e.target.value))}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs tabular-nums"
                  />
                  <button
                    type="submit"
                    className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                  >
                    Registrar
                  </button>
                  {compError && <p className="text-xs text-red-600 sm:col-span-4">{compError}</p>}
                </form>
              )}

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {companies.map((c) => (
                  <div key={c.id} className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs">
                    <div className="font-semibold text-slate-900">{c.name}</div>
                    <div className="mt-1 text-slate-500">
                      {c.industry} · Hasta {c.maxConcurrentPlayers} jugadores
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {adminTab === 'teams' && (
            <div className="space-y-4">
              {showNewTeam && (
                <form onSubmit={handleAddTeam} className="grid grid-cols-1 gap-2.5 rounded-lg border border-slate-200 bg-slate-50 p-4 sm:grid-cols-4">
                  <select
                    aria-label="Empresa del equipo"
                    value={teamCompanyId}
                    onChange={(e) => setTeamCompanyId(e.target.value)}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                  >
                    {companies.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    aria-label="Nombre del equipo"
                    value={teamName}
                    onChange={(e) => setTeamName(e.target.value)}
                    placeholder="Nombre del equipo"
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                  />
                  <input
                    type="text"
                    aria-label="Departamento"
                    value={teamDept}
                    onChange={(e) => setTeamDept(e.target.value)}
                    placeholder="Departamento"
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs"
                  />
                  <button
                    type="submit"
                    className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
                  >
                    Crear equipo
                  </button>
                  {teamError && <p className="text-xs text-red-600 sm:col-span-4">{teamError}</p>}
                </form>
              )}

              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {teams.map((t) => {
                  const comp = companies.find((c) => c.id === t.companyId);
                  return (
                    <div key={t.id} className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 text-xs">
                      <div className="font-semibold text-slate-900">{t.name}</div>
                      <div className="mt-1 text-slate-500">
                        {comp?.name ?? 'Cliente'} · {t.department}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
