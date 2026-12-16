import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CalendarDays,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Gamepad2,
  MessageSquare,
  Mic,
  MicOff,
  Sliders,
  UserCog,
} from 'lucide-react';
import type {
  AvatarConfig,
  ConnectedActor,
  ListenMode,
  PlayerProfile,
  RoomId,
  UserRole,
  VoiceChannel,
  WorkspaceSnapshot,
} from './shared/types';
import {
  computeDelayMetrics,
  inferRoomFromPosition,
  ROOM_METADATA,
} from './shared/leadershipEngine';
import { OfficeViewport3D } from './components/OfficeViewport3D';
import { ConsentEntryModal } from './components/ConsentEntryModal';
import { WaitingRoomView } from './components/WaitingRoomView';
import { TasksAndRolesPanel } from './components/TasksAndRolesPanel';
import { CommunicationPanel } from './components/CommunicationPanel';
import { ConflictsAndDelayPanel } from './components/ConflictsAndDelayPanel';
import { MinigameAndConvivenciaPanel } from './components/MinigameAndConvivenciaPanel';
import { CalendarPanel } from './components/CalendarPanel';
import { AvatarCustomizerModal } from './components/AvatarCustomizerModal';
import { FacilitatorPanel } from './components/FacilitatorPanel';
import { AdminConsoleView } from './components/AdminConsoleView';
import { AnalyticsReportsView } from './components/AnalyticsReportsView';
import { VoiceAudioManager } from './utils/voiceManager';

type PrimaryTab = 'office' | 'admin' | 'analytics';
type DrawerTab = 'tasks' | 'chat' | 'conflicts' | 'minigame' | 'calendar' | 'coach';

function formatTimer(totalSec: number): string {
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export default function App() {
  const initialQuery = useMemo(() => new URLSearchParams(window.location.search), []);
  const [snapshot, setSnapshot] = useState<WorkspaceSnapshot | null>(null);
  const [connectedActors, setConnectedActors] = useState<ConnectedActor[]>([]);
  const [myClientId, setMyClientId] = useState<string>('');
  const [loadError, setLoadError] = useState('');
  const [entered, setEntered] = useState(() => initialQuery.get('autostart') === '1');
  const [userRole, setUserRole] = useState<UserRole>(() => {
    const r = initialQuery.get('role');
    return r === 'admin' || r === 'facilitator' ? r : 'player';
  });
  const [currentPlayerId, setCurrentPlayerId] = useState(() => {
    const r = initialQuery.get('role');
    return r === 'admin' || r === 'facilitator' ? '' : 'pl-sofia';
  });
  const [displayName, setDisplayName] = useState('Sofía Mendoza');
  const [activeTab, setActiveTab] = useState<PrimaryTab>('office');
  const [drawerTab, setDrawerTab] = useState<DrawerTab | null>(null);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [showAvatarModal, setShowAvatarModal] = useState(false);
  const [cameraFocusRoom, setCameraFocusRoom] = useState<RoomId | null>(null);
  const [cameraFocusNonce, setCameraFocusNonce] = useState(0);
  const [currentRoom, setCurrentRoom] = useState<RoomId>('lobby');
  const [celebrationCount, setCelebrationCount] = useState(0);

  // Voice & Waiting Room state
  const [voiceEnabled, setVoiceEnabled] = useState(false);
  const [voiceChannel, setVoiceChannel] = useState<VoiceChannel>(() => {
    const r = initialQuery.get('role');
    return r === 'admin' || r === 'facilitator' ? 'global' : 'proximity';
  });
  const [directTargetClientId, setDirectTargetClientId] = useState<string | null>(null);
  const [listenMode, setListenMode] = useState<ListenMode>(() => {
    const r = initialQuery.get('role');
    return r === 'admin' ? 'all' : 'default';
  });
  const [listenTargetClientIds, setListenTargetClientIds] = useState<string[]>([]);
  const [micLevel, setMicLevel] = useState(0);
  const [micTested, setMicTested] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [isReady, setIsReady] = useState(false);
  const [audioError, setAudioError] = useState('');

  const wsRef = useRef<WebSocket | null>(null);
  const voiceManagerRef = useRef<VoiceAudioManager | null>(null);
  const enteredRef = useRef(entered);
  enteredRef.current = entered;

  const actorStateRef = useRef({
    userRole,
    currentPlayerId,
    displayName,
    currentRoom,
    voiceChannel,
    directTargetClientId,
    listenMode,
    listenTargetClientIds,
    isReady,
    voiceEnabled,
    micTested,
    speaking,
  });
  actorStateRef.current = {
    userRole,
    currentPlayerId,
    displayName,
    currentRoom,
    voiceChannel,
    directTargetClientId,
    listenMode,
    listenTargetClientIds,
    isReady,
    voiceEnabled,
    micTested,
    speaking,
  };

  useEffect(() => {
    const status = snapshot?.activeSession.status;
    document.body.dataset.state = !entered
      ? 'title'
      : status === 'sala_espera'
        ? 'waiting'
        : 'playing';
  }, [entered, snapshot?.activeSession.status]);

  // Ensure keyboard controls never stay stuck when switching between text panels / drawers and 3D canvas
  useEffect(() => {
    window.dispatchEvent(new Event('impulsa:clear-keys'));
    if (activeTab === 'office' && !drawerTab && entered && snapshot?.activeSession.status !== 'sala_espera') {
      const id = window.requestAnimationFrame(() => {
        window.dispatchEvent(new Event('impulsa:focus-canvas'));
      });
      return () => window.cancelAnimationFrame(id);
    }
  }, [activeTab, drawerTab, entered, snapshot?.activeSession.status]);

  const sendWs = useCallback((payload: unknown) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(payload));
    }
  }, []);

  const fetchSnapshot = useCallback(async () => {
    try {
      const res = await fetch('/api/snapshot');
      if (!res.ok) throw new Error('Error al cargar la sesión');
      const data = (await res.json()) as WorkspaceSnapshot;
      setSnapshot(data);
      if (data.connectedActors) setConnectedActors(data.connectedActors);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Error de conexión');
    }
  }, []);

  // Initialize WebRTC Voice Manager once
  useEffect(() => {
    const vm = new VoiceAudioManager();
    vm.onVolumeLevel = (lvl) => setMicLevel(lvl);
    vm.onSpeakingChange = (isSpk) => {
      setSpeaking(isSpk);
      sendWs({ type: 'actor:update', speaking: isSpk });
    };
    voiceManagerRef.current = vm;
    return () => {
      vm.destroy();
      voiceManagerRef.current = null;
    };
  }, [sendWs]);

  useEffect(() => {
    fetchSnapshot();

    let closed = false;
    let reconnectTimer: number | undefined;

    function connectWs() {
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${proto}//${window.location.host}/ws`);
      wsRef.current = ws;

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.type === 'welcome') {
            setMyClientId(msg.clientId);
            setSnapshot(msg.data);
            if (msg.data?.connectedActors) {
              setConnectedActors(msg.data.connectedActors);
            }
            voiceManagerRef.current?.setSignaling(msg.clientId, (signal) => {
              if (ws.readyState === WebSocket.OPEN) {
                ws.send(JSON.stringify(signal));
              }
            });
            if (enteredRef.current) {
              const st = actorStateRef.current;
              ws.send(
                JSON.stringify({
                  type: 'actor:join',
                  role: st.userRole,
                  playerId: st.userRole === 'player' ? st.currentPlayerId : undefined,
                  displayName: st.displayName,
                  room: st.currentRoom,
                  voiceChannel: st.voiceChannel,
                  directTargetClientId: st.directTargetClientId,
                  listenMode: st.listenMode,
                  listenTargetClientIds: st.listenTargetClientIds,
                  ready: st.isReady,
                  voiceEnabled: st.voiceEnabled,
                  micTested: st.micTested,
                })
              );
            }
          } else if (msg.type === 'snapshot') {
            setSnapshot(msg.data);
            if (msg.data?.connectedActors) {
              setConnectedActors(msg.data.connectedActors);
            }
          } else if (msg.type === 'presence:update') {
            setConnectedActors(msg.connectedActors || []);
          } else if (msg.type === 'role:assigned') {
            const nextRole = msg.role as UserRole | undefined;
            if (nextRole) {
              setUserRole(nextRole);
              setVoiceChannel(nextRole === 'player' ? 'proximity' : 'global');
              setListenMode(nextRole === 'admin' ? 'all' : 'default');
              setDirectTargetClientId(null);
              if (nextRole === 'player') {
                setDrawerTab((prev) => (prev === 'coach' ? null : prev));
                setActiveTab('office');
                if (msg.playerId) {
                  setCurrentPlayerId(String(msg.playerId));
                }
              } else {
                setCurrentPlayerId('');
              }
            } else if (msg.playerId) {
              setCurrentPlayerId(String(msg.playerId));
            }
          } else if (msg.type === 'peer:left') {
            voiceManagerRef.current?.removePeer(msg.clientId);
          } else if (msg.type === 'rtc:offer') {
            void voiceManagerRef.current?.handleOffer(msg.fromClientId, msg.sdp);
          } else if (msg.type === 'rtc:answer') {
            void voiceManagerRef.current?.handleAnswer(msg.fromClientId, msg.sdp);
          } else if (msg.type === 'rtc:ice') {
            void voiceManagerRef.current?.handleIceCandidate(msg.fromClientId, msg.candidate);
          } else if (msg.type === 'avatar:moved') {
            setSnapshot((prev) => {
              if (!prev) return prev;
              return {
                ...prev,
                players: prev.players.map((p) =>
                  p.id === msg.playerId
                    ? { ...p, x: msg.x, y: msg.y ?? 0, z: msg.z, yaw: msg.yaw, room: msg.room }
                    : p
                ),
              };
            });
          } else if (msg.type === 'session:tick') {
            setSnapshot((prev) => {
              if (!prev) return prev;
              return {
                ...prev,
                activeSession: {
                  ...prev.activeSession,
                  remainingSeconds: msg.remainingSeconds,
                  status: msg.status,
                },
                minigame: {
                  ...prev.minigame,
                  timeLeftSeconds: msg.minigameTimeLeft,
                  active: msg.minigameActive,
                  lastOutcome: msg.minigameOutcome,
                },
              };
            });
          }
        } catch {
          // Ignore malformed message
        }
      };

      ws.onclose = () => {
        if (!closed) {
          reconnectTimer = window.setTimeout(connectWs, 1500);
        }
      };
    }

    connectWs();

    return () => {
      closed = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      wsRef.current?.close();
    };
  }, [fetchSnapshot]);

  // Sync WebRTC audio peer routing whenever online actors, coordinates, channels, or session state change
  useEffect(() => {
    if (!entered || !myClientId || !snapshot) return;
    const selfActor = connectedActors.find((a) => a.clientId === myClientId);
    voiceManagerRef.current?.syncPeers(
      myClientId,
      selfActor,
      connectedActors,
      snapshot.players,
      snapshot.activeSession.status
    );
  }, [entered, myClientId, connectedActors, snapshot?.players, snapshot?.activeSession.status]);

  const apiPost = async (url: string, body?: unknown) => {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = await res.json();
    if (!res.ok) return { ok: false, error: data.error || 'Error en la operación', data };
    return { ok: true, data };
  };

  const apiPatch = async (url: string, body: unknown) => {
    const res = await fetch(url, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = await res.json();
    if (!res.ok) return { ok: false, error: data.error || 'Error en la actualización', data };
    return { ok: true, data };
  };

  const handleEnterWorkspace = async (
    role: UserRole,
    playerId: string,
    name: string,
    acceptConsent: boolean
  ) => {
    const defaultChannel: VoiceChannel = role === 'player' ? 'proximity' : 'global';
    const defaultListenMode: ListenMode = role === 'admin' ? 'all' : 'default';
    setUserRole(role);
    setCurrentPlayerId(role === 'player' ? playerId : '');
    setDisplayName(name);
    setVoiceChannel(defaultChannel);
    setListenMode(defaultListenMode);
    setDirectTargetClientId(null);

    if (role === 'player' && playerId && acceptConsent) {
      await apiPost(`/api/players/${playerId}/consent`);
    }

    if (role === 'facilitator') {
      setActiveTab('office');
      setDrawerTab('coach');
    } else if (role === 'admin') {
      setActiveTab('office');
      setDrawerTab(null);
    } else {
      setActiveTab('office');
      setDrawerTab(null);
    }
    setEntered(true);

    sendWs({
      type: 'actor:join',
      role,
      playerId: role === 'player' ? playerId : undefined,
      displayName: name,
      room: currentRoom,
      voiceChannel: defaultChannel,
      directTargetClientId: null,
      listenMode: defaultListenMode,
      listenTargetClientIds: [],
      ready: false,
      voiceEnabled,
      micTested,
    });
  };

  const handleMoveLocalPlayer = useCallback(
    (x: number, z: number, yaw: number, y = 0) => {
      if (!currentPlayerId) return;
      sendWs({ type: 'avatar:move', playerId: currentPlayerId, x, y, z, yaw });
      // Optimistically mirror our own movement locally: the server excludes the sender from avatar:moved broadcasts
      setSnapshot((prev) => {
        if (!prev) return prev;
        const room = inferRoomFromPosition(x, z);
        return {
          ...prev,
          players: prev.players.map((p) =>
            p.id === currentPlayerId ? { ...p, x, z, yaw, y, room } : p
          ),
        };
      });
    },
    [currentPlayerId, sendWs]
  );

  const handleRoomChange = useCallback(
    (room: RoomId) => {
      setCurrentRoom(room);
      sendWs({ type: 'actor:update', room });
    },
    [sendWs]
  );

  const handleTeleportRoom = async (room: RoomId) => {
    setCurrentRoom(room);
    if (userRole !== 'player') {
      setCameraFocusRoom(room);
      setCameraFocusNonce((n) => n + 1);
      sendWs({ type: 'actor:update', room });
    } else {
      await apiPost(`/api/players/${currentPlayerId}/teleport`, { room });
      sendWs({ type: 'actor:update', room });
    }
  };

  const handleToggleVoice = async () => {
    const vm = voiceManagerRef.current;
    if (!vm) return;

    if (!voiceEnabled) {
      setAudioError('');
      const res = await vm.startMic();
      if (!res.ok) {
        setAudioError(res.error || 'No se pudo activar el micrófono.');
        return;
      }
      setVoiceEnabled(true);
      setMicTested(true);
      sendWs({ type: 'actor:update', voiceEnabled: true, micTested: true });
      sendWs({
        type: 'voice:toggle',
        playerId: userRole === 'player' ? currentPlayerId : undefined,
        voiceActive: true,
      });
    } else {
      vm.stopMic();
      setVoiceEnabled(false);
      sendWs({ type: 'actor:update', voiceEnabled: false, speaking: false });
      sendWs({
        type: 'voice:toggle',
        playerId: userRole === 'player' ? currentPlayerId : undefined,
        voiceActive: false,
      });
    }
  };

  const handleTestMicLoopback = async () => {
    const vm = voiceManagerRef.current;
    if (!vm) return;
    setAudioError('');
    const res = await vm.recordAndPlaybackTest();
    if (!res.ok) {
      setAudioError(res.error || 'No se pudo completar la prueba de micrófono.');
    } else {
      setMicTested(true);
      sendWs({ type: 'actor:update', micTested: true });
    }
  };

  const handleTestSpeakerTone = async () => {
    const vm = voiceManagerRef.current;
    if (!vm) return;
    setAudioError('');
    const res = await vm.playSpeakerTestTone();
    if (!res.ok && res.error) {
      setAudioError(res.error);
    }
  };

  const handleChangeVoiceChannel = (ch: VoiceChannel) => {
    setVoiceChannel(ch);
    sendWs({ type: 'actor:update', voiceChannel: ch });
  };

  const handleChangeDirectTarget = (targetClientId: string | null) => {
    setDirectTargetClientId(targetClientId);
    sendWs({ type: 'actor:update', directTargetClientId: targetClientId });
  };

  const handleChangeListenMode = (mode: ListenMode) => {
    setListenMode(mode);
    sendWs({ type: 'actor:update', listenMode: mode });
  };

  const handleToggleListenTarget = (targetClientId: string) => {
    setListenTargetClientIds((prev) => {
      const next = prev.includes(targetClientId)
        ? prev.filter((id) => id !== targetClientId)
        : [...prev, targetClientId];
      sendWs({ type: 'actor:update', listenTargetClientIds: next });
      return next;
    });
  };

  const handleToggleReady = () => {
    const next = !isReady;
    setIsReady(next);
    sendWs({ type: 'actor:update', ready: next });
  };

  if (loadError) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
        <div className="max-w-md rounded-xl border border-red-200 bg-white p-6 text-center">
          <h1 className="text-lg font-bold text-slate-900">No se pudo iniciar Impulsa</h1>
          <p className="mt-2 text-sm text-slate-600">{loadError}</p>
          <button
            type="button"
            onClick={fetchSnapshot}
            className="mt-4 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white"
          >
            Reintentar
          </button>
        </div>
      </div>
    );
  }

  if (!snapshot) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="text-sm font-medium text-slate-600">Cargando oficina virtual 3D...</div>
      </div>
    );
  }

  const currentPlayer =
    snapshot.players.find((p) => p.id === currentPlayerId) ?? snapshot.players[0];
  const activeScenario =
    snapshot.scenarios.find((s) => s.id === snapshot.activeSession.scenarioId) ??
    snapshot.scenarios[0];
  const delayMetrics = computeDelayMetrics(snapshot.tasks, snapshot.conflicts);
  const inWaitingRoom = snapshot.activeSession.status === 'sala_espera';
  const isSpectatorMode = userRole !== 'player' || !currentPlayerId;
  const speakingPlayerIds = connectedActors
    .filter((a) => a.speaking && a.playerId)
    .map((a) => a.playerId as string);

  const senderName =
    userRole === 'facilitator'
      ? displayName || 'Coach Lucía Vega'
      : userRole === 'admin'
        ? displayName || 'Administrador Impulsa'
        : currentPlayer.name;

  const switchRoleQuick = (nextRole: UserRole) => {
    const targetPlayerId =
      nextRole === 'player'
        ? currentPlayerId ||
          snapshot.players.find(
            (p) => !connectedActors.some((a) => a.playerId === p.id && a.clientId !== myClientId)
          )?.id ||
          snapshot.players[0]?.id ||
          ''
        : '';
    const targetPlayer = snapshot.players.find((p) => p.id === targetPlayerId);
    const nextName =
      nextRole === 'facilitator'
        ? 'Coach Lucía Vega'
        : nextRole === 'admin'
          ? 'Administrador Impulsa'
          : targetPlayer?.name || currentPlayer.name;
    const nextChannel: VoiceChannel = nextRole === 'player' ? 'proximity' : 'global';
    const nextListenMode: ListenMode = nextRole === 'admin' ? 'all' : 'default';

    setUserRole(nextRole);
    setCurrentPlayerId(targetPlayerId);
    setDisplayName(nextName);
    setVoiceChannel(nextChannel);
    setListenMode(nextListenMode);
    setDirectTargetClientId(null);

    if (nextRole === 'facilitator') {
      setActiveTab('office');
      setDrawerTab('coach');
    } else if (nextRole === 'admin') {
      setActiveTab(inWaitingRoom ? 'office' : 'admin');
    } else {
      setActiveTab('office');
      if (drawerTab === 'coach') setDrawerTab(null);
    }

    sendWs({
      type: 'actor:join',
      role: nextRole,
      playerId: nextRole === 'player' ? targetPlayerId : undefined,
      displayName: nextName,
      room: currentRoom,
      voiceChannel: nextChannel,
      directTargetClientId: null,
      listenMode: nextListenMode,
      listenTargetClientIds: [],
      ready: isReady,
      voiceEnabled,
      micTested,
    });
  };

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-slate-50 text-slate-900">
      {/* Top Bar Contract: 3 zones */}
      <header className="z-30 flex h-14 shrink-0 items-center justify-between gap-3 border-b border-slate-200 bg-white px-3 md:gap-8 md:px-5">
        <a
          href="#oficina"
          onClick={(e) => {
            e.preventDefault();
            setActiveTab('office');
          }}
          className="shrink-0 whitespace-nowrap text-base font-bold tracking-tight text-slate-900 md:text-lg"
        >
          Consultora Impulsa
        </a>

        <nav className="hidden items-center gap-6 overflow-x-auto text-sm font-medium md:flex">
          <button
            type="button"
            onClick={() => {
              setActiveTab('office');
              if (drawerTab === 'coach') setDrawerTab(null);
            }}
            className={`shrink-0 whitespace-nowrap border-b-2 py-4 transition-colors ${
              activeTab === 'office' && (inWaitingRoom || drawerTab !== 'coach')
                ? 'border-blue-600 text-slate-900'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            {inWaitingRoom ? 'Sala de Espera' : 'Oficina 3D'}
          </button>
          {(userRole === 'facilitator' || userRole === 'admin') && (
            <button
              type="button"
              onClick={() => {
                setActiveTab('office');
                setDrawerTab('coach');
              }}
              className={`shrink-0 whitespace-nowrap border-b-2 py-4 transition-colors ${
                activeTab === 'office' && !inWaitingRoom && drawerTab === 'coach'
                  ? 'border-blue-600 text-slate-900'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              Panel Facilitador
            </button>
          )}
          {userRole === 'admin' && (
            <button
              type="button"
              onClick={() => setActiveTab('admin')}
              className={`shrink-0 whitespace-nowrap border-b-2 py-4 transition-colors ${
                activeTab === 'admin'
                  ? 'border-blue-600 text-slate-900'
                  : 'border-transparent text-slate-600 hover:text-slate-900'
              }`}
            >
              Administración
            </button>
          )}
          <button
            type="button"
            onClick={() => setActiveTab('analytics')}
            className={`shrink-0 whitespace-nowrap border-b-2 py-4 transition-colors ${
              activeTab === 'analytics'
                ? 'border-blue-600 text-slate-900'
                : 'border-transparent text-slate-600 hover:text-slate-900'
            }`}
          >
            Analítica y Reportes
          </button>
        </nav>

        <div className="flex min-w-0 shrink-0 items-center gap-2">
          <div className="truncate whitespace-nowrap rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700">
            {userRole === 'admin'
              ? 'Administrador'
              : userRole === 'facilitator'
                ? 'Facilitador / Coach'
                : `${currentPlayer.name} · ${currentPlayer.teamRole}`}
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="relative flex-1 overflow-hidden">
        {activeTab === 'office' && inWaitingRoom ? (
          <WaitingRoomView
            userRole={userRole}
            myClientId={myClientId}
            roomCode={snapshot.activeSession.roomCode || 'IMP-101'}
            roomName={snapshot.activeSession.roomName}
            currentPlayer={currentPlayer}
            players={snapshot.players}
            scenarios={snapshot.scenarios}
            activeScenarioId={snapshot.activeSession.scenarioId}
            connectedActors={connectedActors}
            messages={snapshot.messages}
            voiceEnabled={voiceEnabled}
            micLevel={micLevel}
            micTested={micTested}
            isReady={isReady}
            audioError={audioError}
            onToggleReady={handleToggleReady}
            onToggleVoice={handleToggleVoice}
            onTestMicLoopback={handleTestMicLoopback}
            onTestSpeakerTone={handleTestSpeakerTone}
            onOpenAvatarModal={() => setShowAvatarModal(true)}
            onSendMessage={async (text) => {
              await apiPost('/api/messages', {
                room: 'lobby',
                senderId: userRole === 'player' ? currentPlayerId : userRole,
                senderName,
                senderRole: userRole,
                text,
              });
            }}
            onAdminAssignActorRole={async (targetClientId, payload) => {
              await apiPost(`/api/actors/${targetClientId}/assign-role`, payload);
            }}
            onAdminBeginGame={async (scenarioId) => {
              await apiPost('/api/sessions/begin', { scenarioId });
            }}
          />
        ) : null}

        <div
          className={
            activeTab === 'office' && !inWaitingRoom ? 'relative flex h-full w-full' : 'hidden'
          }
        >
          {/* 3D Virtual Office Canvas Container */}
          <div className="relative flex-1 overflow-hidden">
            <OfficeViewport3D
              players={snapshot.players}
              currentPlayerId={currentPlayerId}
              speakingPlayerIds={speakingPlayerIds}
              cameraFocusRoom={cameraFocusRoom}
              cameraFocusNonce={cameraFocusNonce}
              celebrationTriggerCount={celebrationCount}
              isSpectatorMode={isSpectatorMode}
              onMoveLocalPlayer={handleMoveLocalPlayer}
              onRoomChange={handleRoomChange}
            />

            {/* Compact Top-Left HUD */}
            <div className="pointer-events-none absolute top-3 left-3 z-10 max-w-sm rounded-xl border border-slate-200 bg-white/95 px-3.5 py-2.5 shadow-sm">
              <div className="flex items-center justify-between gap-3">
                <span className="truncate text-xs font-semibold text-slate-900">
                  {activeScenario?.title}
                </span>
                <span className="font-mono-tabular shrink-0 text-sm font-bold text-blue-700">
                  {formatTimer(snapshot.activeSession.remainingSeconds)}
                </span>
              </div>
              <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-600">
                <span>{ROOM_METADATA[currentRoom].shortLabel}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular">Estrés {snapshot.activeSession.stressIndex}%</span>
                <span aria-hidden="true">·</span>
                <span
                  className={
                    delayMetrics.riskLevel === 'critico'
                      ? 'font-semibold text-red-700'
                      : delayMetrics.riskLevel === 'precaucion'
                        ? 'font-semibold text-amber-700'
                        : 'font-semibold text-emerald-700'
                  }
                >
                  Bloqueos: {delayMetrics.activeBlockers}
                </span>
                {userRole !== 'player' && (
                  <>
                    <span aria-hidden="true">·</span>
                    <button
                      type="button"
                      onClick={() => switchRoleQuick('player')}
                      className="pointer-events-auto font-semibold text-blue-700 hover:underline"
                    >
                      Usar avatar
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Unified Collapsible Bottom Dock (Single-Row) */}
            <div className="pointer-events-none absolute inset-x-0 bottom-4 z-10 flex flex-col items-center px-3">
              <button
                type="button"
                onClick={() => setDockCollapsed((c) => !c)}
                className="pointer-events-auto mb-1.5 inline-flex items-center gap-1 whitespace-nowrap rounded-t-lg border border-b-0 border-slate-200 bg-white/95 px-3 py-1 text-xs font-medium text-slate-700 shadow-sm hover:bg-slate-50"
              >
                {dockCollapsed ? (
                  <>
                    <ChevronUp className="h-3.5 w-3.5" />
                    <span>Mostrar controles</span>
                  </>
                ) : (
                  <>
                    <ChevronDown className="h-3.5 w-3.5" />
                    <span>Ocultar controles</span>
                  </>
                )}
              </button>

              {!dockCollapsed && (
                <div className="pointer-events-auto flex max-w-full flex-nowrap items-center gap-1.5 overflow-x-auto rounded-xl border border-slate-200 bg-white/95 px-2.5 py-1.5 shadow-md">
                  {/* Room Teleport / Camera Focus */}
                  <label htmlFor="dock-room-select" className="sr-only">
                    Mover a sala
                  </label>
                  <select
                    id="dock-room-select"
                    value={currentRoom}
                    onChange={(e) => handleTeleportRoom(e.target.value as RoomId)}
                    className="shrink-0 rounded-md border border-slate-300 bg-slate-50 px-2 py-1.5 text-xs font-semibold text-slate-800"
                  >
                    {(['lobby', 'meeting', 'crisis', 'lounge', 'arena'] as RoomId[]).map((r) => (
                      <option key={r} value={r}>
                        Sala: {ROOM_METADATA[r].shortLabel}
                      </option>
                    ))}
                  </select>

                  {/* Workspace Tools */}
                  <div className="flex shrink-0 items-center gap-1 border-l border-slate-200 pl-1.5">
                    <button
                      type="button"
                      onClick={() => setDrawerTab(drawerTab === 'tasks' ? null : 'tasks')}
                      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2.5 py-1.5 text-xs font-medium ${
                        drawerTab === 'tasks'
                          ? 'bg-slate-900 text-white'
                          : 'text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <ClipboardList className="h-3.5 w-3.5" />
                      <span>Tareas</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDrawerTab(drawerTab === 'chat' ? null : 'chat')}
                      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2.5 py-1.5 text-xs font-medium ${
                        drawerTab === 'chat'
                          ? 'bg-slate-900 text-white'
                          : 'text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <MessageSquare className="h-3.5 w-3.5" />
                      <span>Chat y voz</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDrawerTab(drawerTab === 'conflicts' ? null : 'conflicts')}
                      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2.5 py-1.5 text-xs font-medium ${
                        drawerTab === 'conflicts'
                          ? 'bg-slate-900 text-white'
                          : 'text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <AlertTriangle className="h-3.5 w-3.5" />
                      <span>Conflictos ({delayMetrics.activeBlockers})</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDrawerTab(drawerTab === 'minigame' ? null : 'minigame')}
                      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2.5 py-1.5 text-xs font-medium ${
                        drawerTab === 'minigame'
                          ? 'bg-slate-900 text-white'
                          : 'text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <Gamepad2 className="h-3.5 w-3.5" />
                      <span>Juego y convivencia</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDrawerTab(drawerTab === 'calendar' ? null : 'calendar')}
                      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2.5 py-1.5 text-xs font-medium ${
                        drawerTab === 'calendar'
                          ? 'bg-slate-900 text-white'
                          : 'text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      <CalendarDays className="h-3.5 w-3.5" />
                      <span>Calendario</span>
                    </button>
                    {userRole === 'facilitator' && (
                      <button
                        type="button"
                        onClick={() => setDrawerTab(drawerTab === 'coach' ? null : 'coach')}
                        className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md px-2.5 py-1.5 text-xs font-medium ${
                          drawerTab === 'coach'
                            ? 'bg-blue-700 text-white'
                            : 'text-blue-700 hover:bg-blue-50'
                        }`}
                      >
                        <Sliders className="h-3.5 w-3.5" />
                        <span>Coaching</span>
                      </button>
                    )}
                  </div>

                  {/* Avatar + Live Voice Controls */}
                  <div className="flex shrink-0 items-center gap-1 border-l border-slate-200 pl-1.5">
                    {userRole === 'player' && (
                      <button
                        type="button"
                        onClick={() => setShowAvatarModal(true)}
                        className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50"
                      >
                        <UserCog className="h-3.5 w-3.5" />
                        <span>Avatar</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleToggleVoice}
                      aria-label={voiceEnabled ? 'Desactivar voz' : 'Activar voz'}
                      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md border px-2.5 py-1.5 text-xs font-medium ${
                        voiceEnabled
                          ? 'border-emerald-600 bg-emerald-600 text-white'
                          : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      {voiceEnabled ? (
                        <Mic className="h-3.5 w-3.5" />
                      ) : (
                        <MicOff className="h-3.5 w-3.5" />
                      )}
                      <span>{voiceEnabled ? 'Voz' : 'Mudo'}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Right Interactive Side Drawer */}
          {drawerTab && (
            <aside className="z-20 h-full w-full shrink-0 overflow-y-auto border-l border-slate-200 bg-white p-5 sm:w-[400px]">
              {drawerTab === 'tasks' && (
                <TasksAndRolesPanel
                  tasks={snapshot.tasks}
                  players={snapshot.players}
                  currentPlayerId={currentPlayerId}
                  onCreateTask={async (payload) => {
                    await apiPost('/api/tasks', payload);
                  }}
                  onUpdateTask={async (taskId, patch) => {
                    return apiPatch(`/api/tasks/${taskId}`, patch);
                  }}
                />
              )}

              {drawerTab === 'chat' && (
                <CommunicationPanel
                  messages={snapshot.messages}
                  currentRoom={currentRoom}
                  players={snapshot.players}
                  connectedActors={connectedActors}
                  myClientId={myClientId}
                  currentPlayerId={currentPlayerId}
                  currentTeamRole={currentPlayer.teamRole}
                  sessionStatus={snapshot.activeSession.status}
                  senderName={senderName}
                  senderRole={userRole}
                  voiceActive={voiceEnabled}
                  voiceChannel={voiceChannel}
                  directTargetClientId={directTargetClientId}
                  listenMode={listenMode}
                  listenTargetClientIds={listenTargetClientIds}
                  micLevel={micLevel}
                  audioError={audioError}
                  onToggleVoice={handleToggleVoice}
                  onChangeVoiceChannel={handleChangeVoiceChannel}
                  onChangeDirectTarget={handleChangeDirectTarget}
                  onChangeListenMode={handleChangeListenMode}
                  onToggleListenTarget={handleToggleListenTarget}
                  onSendMessage={async (room, text) => {
                    await apiPost('/api/messages', {
                      room,
                      senderId: userRole === 'player' ? currentPlayerId : userRole,
                      senderName,
                      senderRole: userRole,
                      text,
                    });
                  }}
                  onTeleportRoom={handleTeleportRoom}
                />
              )}

              {drawerTab === 'conflicts' && (
                <ConflictsAndDelayPanel
                  conflicts={snapshot.conflicts}
                  tasks={snapshot.tasks}
                  currentPlayerId={currentPlayerId}
                  onResolveConflict={async (conflictId, playerId, optionId, notes) => {
                    const res = await apiPost(`/api/conflicts/${conflictId}/resolve`, {
                      playerId,
                      optionId,
                      notes,
                    });
                    if (res.ok && res.data?.conflict?.status === 'resuelto') {
                      setCelebrationCount((c) => c + 1);
                    }
                    return {
                      ok: res.ok,
                      summary: res.data?.summary,
                      error: res.error,
                    };
                  }}
                />
              )}

              {drawerTab === 'minigame' && (
                <MinigameAndConvivenciaPanel
                  minigame={snapshot.minigame}
                  convivencia={snapshot.convivencia}
                  players={snapshot.players}
                  currentPlayerId={currentPlayerId}
                  onStartMinigame={async () => {
                    await apiPost('/api/minigame/start');
                  }}
                  onClaimNode={async (nodeId, playerId) => {
                    await apiPost('/api/minigame/claim', { nodeId, playerId });
                  }}
                  onTriggerConvivencia={async (title, category, initiatorId) => {
                    await apiPost('/api/convivencia', { title, category, initiatorId });
                    setCelebrationCount((c) => c + 1);
                  }}
                />
              )}

              {drawerTab === 'calendar' && (
                <CalendarPanel
                  activities={snapshot.calendar}
                  players={snapshot.players}
                  onAddActivity={async (payload) => {
                    await apiPost('/api/calendar', payload);
                  }}
                  onUpdateStatus={async (id, status) => {
                    await apiPatch(`/api/calendar/${id}`, { status });
                  }}
                />
              )}

              {drawerTab === 'coach' && (
                <FacilitatorPanel
                  session={snapshot.activeSession}
                  players={snapshot.players}
                  tasks={snapshot.tasks}
                  feedback={snapshot.feedback}
                  cameraFocusRoom={cameraFocusRoom}
                  onSetCameraFocus={(room) => {
                    setCameraFocusRoom(room);
                    setCameraFocusNonce((n) => n + 1);
                    if (room) {
                      setCurrentRoom(room);
                      sendWs({ type: 'actor:update', room });
                    }
                  }}
                  onControlSession={async (action) => {
                    await apiPost('/api/sessions/control', { action });
                  }}
                  onInjectConflict={async (payload) => {
                    await apiPost('/api/conflicts', payload);
                  }}
                  onSendIntervention={async (room, text) => {
                    await apiPost('/api/messages', {
                      room,
                      senderId: 'coach-1',
                      senderName: 'Coach Lucía Vega (Impulsa)',
                      senderRole: 'facilitator',
                      text,
                      kind: 'intervention',
                    });
                  }}
                  onSubmitFeedback={async (payload) => {
                    await apiPost('/api/feedback', payload);
                  }}
                />
              )}
            </aside>
          )}
        </div>

        {activeTab === 'admin' && (
          <div className="h-full overflow-y-auto">
            <AdminConsoleView
              companies={snapshot.companies}
              teams={snapshot.teams}
              scenarios={snapshot.scenarios}
              activeSession={snapshot.activeSession}
              onCreateCompany={async (name, industry, maxConcurrentPlayers) => {
                await apiPost('/api/companies', { name, industry, maxConcurrentPlayers });
              }}
              onCreateTeam={async (companyId, name, department) => {
                await apiPost('/api/teams', { companyId, name, department });
              }}
              onCreateScenario={async (payload) => {
                await apiPost('/api/scenarios', payload);
              }}
              onStartSession={async (companyId, teamId, scenarioId, toWaitingRoom) => {
                await apiPost('/api/sessions/start', {
                  companyId,
                  teamId,
                  scenarioId,
                  toWaitingRoom,
                });
                setActiveTab('office');
              }}
            />
          </div>
        )}

        {activeTab === 'analytics' && (
          <div className="h-full overflow-y-auto">
            <AnalyticsReportsView
              session={snapshot.activeSession}
              players={snapshot.players}
              tasks={snapshot.tasks}
              conflicts={snapshot.conflicts}
              feedback={snapshot.feedback}
            />
          </div>
        )}
      </main>

      {!entered && (
        <ConsentEntryModal
          players={snapshot.players}
          connectedActors={connectedActors}
          myClientId={myClientId}
          scenarios={snapshot.scenarios}
          activeScenarioId={snapshot.activeSession.scenarioId}
          activeRoomCode={snapshot.activeSession.roomCode || 'IMP-101'}
          activeRoomName={snapshot.activeSession.roomName}
          onCreateRoom={async ({ roomName, scenarioId }) => {
            const res = await apiPost('/api/rooms', {
              roomName,
              scenarioId,
              companyId: snapshot.activeSession.companyId,
              teamId: snapshot.activeSession.teamId,
            });
            return { ok: res.ok, error: res.error };
          }}
          onValidateJoinRoom={async (roomCode) => {
            const res = await apiPost('/api/rooms/join', { roomCode });
            return { ok: res.ok, error: res.error };
          }}
          onCreateCustomPlayer={async (name) => {
            const res = await apiPost('/api/players', {
              name,
              teamRole: 'Coordinador Técnico',
            });
            if (res.ok && res.data) {
              return res.data as PlayerProfile;
            }
            return null;
          }}
          onEnter={handleEnterWorkspace}
        />
      )}

      {showAvatarModal && (
        <AvatarCustomizerModal
          player={currentPlayer}
          onClose={() => setShowAvatarModal(false)}
          onSave={async (avatar: AvatarConfig) => {
            await apiPatch(`/api/players/${currentPlayer.id}/avatar`, { avatar });
          }}
        />
      )}
    </div>
  );
}
