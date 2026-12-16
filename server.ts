import crypto from 'node:crypto';
import http from 'node:http';
import path from 'node:path';
import express from 'express';
import { WebSocketServer, WebSocket } from 'ws';
import { ImpulsaStore } from './server/store.ts';
import { computeDelayMetrics, rankPotentialLeaders } from './src/shared/leadershipEngine.ts';
import { isValidRoomCodeMatch, isValidTeamRole, isValidUserRole } from './src/shared/roomRules.ts';
import type {
  ConnectedActor,
  ListenMode,
  RoomId,
  TeamRole,
  UserRole,
  VoiceChannel,
} from './src/shared/types.ts';

async function bootstrap() {
  const app = express();
  app.use(express.json());

  const store = new ImpulsaStore();
  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  const clients = new Map<WebSocket, { clientId: string; actor?: ConnectedActor }>();

  function getConnectedActors(): ConnectedActor[] {
    const list: ConnectedActor[] = [];
    for (const entry of clients.values()) {
      if (entry.actor) list.push(entry.actor);
    }
    return list;
  }

  function getFullSnapshot() {
    return {
      ...store.getSnapshot(),
      connectedActors: getConnectedActors(),
    };
  }

  function sendToClient(targetClientId: string, payload: unknown) {
    const serialized = JSON.stringify(payload);
    for (const [sock, entry] of clients.entries()) {
      if (entry.clientId === targetClientId && sock.readyState === WebSocket.OPEN) {
        sock.send(serialized);
        return;
      }
    }
  }

  function broadcast(payload: unknown, exclude?: WebSocket) {
    const serialized = JSON.stringify(payload);
    for (const client of wss.clients) {
      if (client !== exclude && client.readyState === WebSocket.OPEN) {
        client.send(serialized);
      }
    }
  }

  function broadcastPresence() {
    broadcast({ type: 'presence:update', connectedActors: getConnectedActors() });
  }

  function broadcastSnapshot() {
    broadcast({ type: 'snapshot', data: getFullSnapshot() });
  }

  wss.on('connection', (ws) => {
    const clientId = `peer-${crypto.randomUUID().slice(0, 8)}`;
    clients.set(ws, { clientId });

    ws.send(
      JSON.stringify({
        type: 'welcome',
        clientId,
        data: getFullSnapshot(),
      })
    );

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw.toString()) as
          | {
              type: 'actor:join';
              role: UserRole;
              playerId?: string;
              teamRole?: TeamRole;
              displayName: string;
              room?: RoomId;
              x?: number;
              z?: number;
              voiceChannel?: VoiceChannel;
              directTargetClientId?: string | null;
              listenMode?: ListenMode;
              listenTargetClientIds?: string[];
              ready?: boolean;
              voiceEnabled?: boolean;
              micTested?: boolean;
            }
          | {
              type: 'actor:update';
              room?: RoomId;
              x?: number;
              z?: number;
              teamRole?: TeamRole;
              voiceChannel?: VoiceChannel;
              directTargetClientId?: string | null;
              listenMode?: ListenMode;
              listenTargetClientIds?: string[];
              ready?: boolean;
              voiceEnabled?: boolean;
              micTested?: boolean;
              speaking?: boolean;
              displayName?: string;
            }
          | { type: 'avatar:move'; playerId: string; x: number; y?: number; z: number; yaw: number }
          | { type: 'voice:toggle'; playerId?: string; voiceActive: boolean }
          | { type: 'rtc:offer'; toClientId: string; sdp: unknown }
          | { type: 'rtc:answer'; toClientId: string; sdp: unknown }
          | { type: 'rtc:ice'; toClientId: string; candidate: unknown };

        const entry = clients.get(ws);
        if (!entry) return;

        if (msg.type === 'actor:join') {
          const defaultChannel: VoiceChannel = msg.role === 'player' ? 'proximity' : 'global';
          const linkedPlayer = msg.playerId
            ? store.getSnapshot().players.find((p) => p.id === msg.playerId)
            : undefined;
          entry.actor = {
            clientId: entry.clientId,
            role: msg.role,
            playerId: msg.playerId,
            teamRole: msg.teamRole || linkedPlayer?.teamRole,
            displayName: msg.displayName || 'Participante',
            room: msg.room || linkedPlayer?.room || 'lobby',
            x: typeof msg.x === 'number' ? msg.x : linkedPlayer?.x,
            z: typeof msg.z === 'number' ? msg.z : linkedPlayer?.z,
            voiceChannel: msg.voiceChannel || defaultChannel,
            directTargetClientId: msg.directTargetClientId ?? null,
            listenMode: msg.listenMode || (msg.role === 'admin' ? 'all' : 'default'),
            listenTargetClientIds: Array.isArray(msg.listenTargetClientIds)
              ? msg.listenTargetClientIds
              : [],
            ready: Boolean(msg.ready),
            voiceEnabled: Boolean(msg.voiceEnabled),
            micTested: Boolean(msg.micTested),
            speaking: false,
            joinedAt: entry.actor?.joinedAt || new Date().toISOString(),
          };
          if (msg.role === 'player' && msg.playerId) {
            store.setPlayerOnline(msg.playerId, true);
          }
          broadcastPresence();
        } else if (msg.type === 'actor:update' && entry.actor) {
          if (msg.room) entry.actor.room = msg.room;
          if (typeof msg.x === 'number') entry.actor.x = msg.x;
          if (typeof msg.z === 'number') entry.actor.z = msg.z;
          if (msg.teamRole) entry.actor.teamRole = msg.teamRole;
          if (msg.voiceChannel) entry.actor.voiceChannel = msg.voiceChannel;
          if ('directTargetClientId' in msg) {
            entry.actor.directTargetClientId = msg.directTargetClientId ?? null;
          }
          if (msg.listenMode) entry.actor.listenMode = msg.listenMode;
          if (Array.isArray(msg.listenTargetClientIds)) {
            entry.actor.listenTargetClientIds = msg.listenTargetClientIds;
          }
          if (typeof msg.ready === 'boolean') entry.actor.ready = msg.ready;
          if (typeof msg.voiceEnabled === 'boolean') {
            entry.actor.voiceEnabled = msg.voiceEnabled;
            if (entry.actor.playerId) {
              store.toggleVoice(entry.actor.playerId, msg.voiceEnabled);
            }
          }
          if (typeof msg.micTested === 'boolean') entry.actor.micTested = msg.micTested;
          if (typeof msg.speaking === 'boolean') entry.actor.speaking = msg.speaking;
          if (msg.displayName) entry.actor.displayName = msg.displayName;
          broadcastPresence();
        } else if (msg.type === 'avatar:move' && msg.playerId) {
          const updated = store.movePlayer(
            msg.playerId,
            msg.x,
            msg.z,
            msg.yaw,
            typeof msg.y === 'number' ? msg.y : 0
          );
          if (updated) {
            if (entry.actor && entry.actor.playerId === msg.playerId) {
              entry.actor.room = updated.room;
              entry.actor.x = updated.x;
              entry.actor.z = updated.z;
            }
            broadcast(
              {
                type: 'avatar:moved',
                playerId: updated.id,
                x: updated.x,
                y: updated.y ?? 0,
                z: updated.z,
                yaw: updated.yaw,
                room: updated.room,
              },
              ws
            );
          }
        } else if (msg.type === 'voice:toggle') {
          const voiceVal = Boolean(msg.voiceActive);
          if (entry.actor) {
            entry.actor.voiceEnabled = voiceVal;
          }
          if (msg.playerId) {
            store.toggleVoice(msg.playerId, voiceVal);
          }
          broadcastSnapshot();
        } else if (msg.type === 'rtc:offer' && msg.toClientId) {
          sendToClient(msg.toClientId, {
            type: 'rtc:offer',
            fromClientId: entry.clientId,
            sdp: msg.sdp,
          });
        } else if (msg.type === 'rtc:answer' && msg.toClientId) {
          sendToClient(msg.toClientId, {
            type: 'rtc:answer',
            fromClientId: entry.clientId,
            sdp: msg.sdp,
          });
        } else if (msg.type === 'rtc:ice' && msg.toClientId) {
          sendToClient(msg.toClientId, {
            type: 'rtc:ice',
            fromClientId: entry.clientId,
            candidate: msg.candidate,
          });
        }
      } catch {
        // Ignore malformed websocket frames
      }
    });

    ws.on('close', () => {
      const removed = clients.get(ws);
      clients.delete(ws);
      if (removed) {
        broadcast({ type: 'peer:left', clientId: removed.clientId });
        broadcastPresence();
      }
    });
  });

  // Authoritative 1-second timer tick for session & cooperative minigame
  setInterval(() => {
    const { changed } = store.tickSession();
    if (changed) {
      const snap = store.getSnapshot();
      broadcast({
        type: 'session:tick',
        remainingSeconds: snap.activeSession.remainingSeconds,
        status: snap.activeSession.status,
        minigameTimeLeft: snap.minigame.timeLeftSeconds,
        minigameActive: snap.minigame.active,
        minigameOutcome: snap.minigame.lastOutcome,
      });
    }
  }, 1000);

  // REST Endpoints
  app.get('/api/snapshot', (_req, res) => {
    res.json(getFullSnapshot());
  });

  app.post('/api/rooms', (req, res) => {
    const { roomName, companyId, teamId, scenarioId, customCode } = req.body ?? {};
    const session = store.createLobbyRoom({
      roomName: roomName ? String(roomName) : undefined,
      companyId: companyId ? String(companyId) : undefined,
      teamId: teamId ? String(teamId) : undefined,
      scenarioId: scenarioId ? String(scenarioId) : undefined,
      customCode: customCode ? String(customCode) : undefined,
    });
    broadcastSnapshot();
    res.status(201).json({ session, roomCode: session.roomCode });
  });

  app.post('/api/rooms/join', (req, res) => {
    const { roomCode } = req.body ?? {};
    const snap = store.getSnapshot();
    const activeCode = snap.activeSession.roomCode;
    if (roomCode && !isValidRoomCodeMatch(String(roomCode), activeCode)) {
      return res.status(404).json({
        error: `No encontramos una sala activa con el código "${String(roomCode).toUpperCase()}". Sala activa: ${activeCode}.`,
      });
    }
    res.json({ ok: true, session: snap.activeSession });
  });

  app.post('/api/actors/:clientId/assign-role', (req, res) => {
    const targetClientId = req.params.clientId;
    const { role, teamRole } = req.body ?? {};

    let targetEntry: { clientId: string; actor?: ConnectedActor } | undefined;
    for (const entry of clients.values()) {
      if (entry.clientId === targetClientId) {
        targetEntry = entry;
        break;
      }
    }
    if (!targetEntry || !targetEntry.actor) {
      return res.status(404).json({ error: 'Participante no conectado.' });
    }

    const actor = targetEntry.actor;
    if (role && isValidUserRole(String(role))) {
      actor.role = role as UserRole;
      actor.voiceChannel = actor.role === 'player' ? 'proximity' : 'global';
      actor.listenMode = actor.role === 'admin' ? 'all' : 'default';
      actor.directTargetClientId = null;
      if (actor.role === 'player' && !actor.playerId) {
        const snap = store.getSnapshot();
        const existing =
          snap.players.find((p) => p.name.toLowerCase() === actor.displayName.toLowerCase()) ||
          store.createCustomPlayer(actor.displayName, (isValidTeamRole(String(teamRole)) ? teamRole : 'Coordinador Técnico') as TeamRole);
        actor.playerId = existing.id;
        actor.x = existing.x;
        actor.z = existing.z;
        actor.room = existing.room;
        actor.teamRole = existing.teamRole;
      }
    }

    if (teamRole && isValidTeamRole(String(teamRole)) && actor.playerId) {
      const updatedPlayer = store.assignPlayerRole(actor.playerId, teamRole as TeamRole);
      if (updatedPlayer) {
        actor.teamRole = updatedPlayer.teamRole;
        actor.x = updatedPlayer.x;
        actor.z = updatedPlayer.z;
        actor.room = updatedPlayer.room;
      }
    }

    const latestPlayer = actor.playerId
      ? store.getSnapshot().players.find((p) => p.id === actor.playerId)
      : undefined;
    if (latestPlayer) {
      actor.teamRole = latestPlayer.teamRole;
    }

    sendToClient(targetClientId, {
      type: 'role:assigned',
      role: actor.role,
      playerId: actor.playerId,
      teamRole: latestPlayer?.teamRole,
    });
    broadcastSnapshot();
    broadcastPresence();
    res.json({ ok: true, actor });
  });

  app.post('/api/players', (req, res) => {
    const { name, teamRole } = req.body ?? {};
    if (!name || !String(name).trim()) {
      return res.status(400).json({ error: 'El nombre del colaborador es obligatorio.' });
    }
    const player = store.createCustomPlayer(
      String(name),
      (teamRole || 'Coordinador Técnico') as TeamRole
    );
    broadcastSnapshot();
    res.status(201).json(player);
  });

  app.patch('/api/players/:id/role', (req, res) => {
    const { teamRole } = req.body ?? {};
    if (!teamRole || !isValidTeamRole(String(teamRole))) {
      return res.status(400).json({ error: 'Rol de equipo inválido.' });
    }
    const updated = store.assignPlayerRole(req.params.id, teamRole as TeamRole);
    if (!updated) return res.status(404).json({ error: 'Jugador no encontrado.' });
    for (const entry of clients.values()) {
      if (entry.actor && entry.actor.playerId === updated.id) {
        entry.actor.teamRole = updated.teamRole;
        sendToClient(entry.clientId, {
          type: 'role:assigned',
          role: entry.actor.role,
          playerId: entry.actor.playerId,
          teamRole: updated.teamRole,
        });
      }
    }
    broadcastSnapshot();
    broadcastPresence();
    res.json(updated);
  });

  app.post('/api/companies', (req, res) => {
    const { name, industry, maxConcurrentPlayers } = req.body ?? {};
    if (!name || !industry) {
      return res.status(400).json({ error: 'Nombre e industria son obligatorios.' });
    }
    const company = store.createCompany(String(name), String(industry), Number(maxConcurrentPlayers));
    broadcastSnapshot();
    res.status(201).json(company);
  });

  app.post('/api/teams', (req, res) => {
    const { companyId, name, department } = req.body ?? {};
    if (!companyId || !name || !department) {
      return res.status(400).json({ error: 'Empresa, nombre y departamento son obligatorios.' });
    }
    const team = store.createTeam(String(companyId), String(name), String(department));
    broadcastSnapshot();
    res.status(201).json(team);
  });

  app.post('/api/scenarios', (req, res) => {
    const { title, description, complexity, durationMinutes, stressLevel, objectives } = req.body ?? {};
    if (!title || !description) {
      return res.status(400).json({ error: 'Título y descripción del escenario son obligatorios.' });
    }
    const scenario = store.createScenario({
      title: String(title),
      description: String(description),
      complexity: complexity || 'media',
      durationMinutes: Number(durationMinutes) || 20,
      stressLevel: Number(stressLevel) || 55,
      objectives: Array.isArray(objectives) ? objectives.map(String) : ['Completar entregables en equipo'],
    });
    broadcastSnapshot();
    res.status(201).json(scenario);
  });

  app.post('/api/sessions/start', (req, res) => {
    const { companyId, teamId, scenarioId, toWaitingRoom } = req.body ?? {};
    if (!companyId || !teamId || !scenarioId) {
      return res.status(400).json({ error: 'Empresa, equipo y escenario son requeridos.' });
    }
    const session = store.startSession(
      String(companyId),
      String(teamId),
      String(scenarioId),
      Boolean(toWaitingRoom)
    );
    broadcastSnapshot();
    res.json(session);
  });

  app.post('/api/sessions/begin', (req, res) => {
    const { scenarioId } = req.body ?? {};
    const session = store.beginFromWaitingRoom(scenarioId ? String(scenarioId) : undefined);
    broadcastSnapshot();
    res.json(session);
  });

  app.post('/api/sessions/lobby', (_req, res) => {
    const session = store.returnToWaitingRoom();
    broadcastSnapshot();
    res.json(session);
  });

  app.post('/api/sessions/control', (req, res) => {
    const { action } = req.body ?? {};
    if (!['pause', 'resume', 'finish', 'boost_stress', 'calm_stress'].includes(action)) {
      return res.status(400).json({ error: 'Acción inválida.' });
    }
    const session = store.controlSession(action);
    broadcastSnapshot();
    res.json(session);
  });

  app.post('/api/players/:id/consent', (req, res) => {
    const updated = store.acceptConsent(req.params.id);
    if (!updated) return res.status(404).json({ error: 'Jugador no encontrado.' });
    broadcastSnapshot();
    res.json(updated);
  });

  app.post('/api/players/:id/teleport', (req, res) => {
    const room = req.body?.room as RoomId;
    const updated = store.teleportPlayer(req.params.id, room);
    if (!updated) return res.status(404).json({ error: 'Jugador o sala inválida.' });
    for (const entry of clients.values()) {
      if (entry.actor && entry.actor.playerId === updated.id) {
        entry.actor.room = updated.room;
      }
    }
    broadcastSnapshot();
    res.json(updated);
  });

  app.patch('/api/players/:id/avatar', (req, res) => {
    const { avatar, teamRole } = req.body ?? {};
    const updated = store.updateAvatar(req.params.id, avatar ?? {}, teamRole);
    if (!updated) return res.status(404).json({ error: 'Jugador no encontrado.' });
    broadcastSnapshot();
    res.json(updated);
  });

  app.post('/api/tasks', (req, res) => {
    const { title, description, assigneeId, assignedRole, priority, dueMinutes, creatorId } = req.body ?? {};
    if (!title || !assigneeId || !assignedRole) {
      return res.status(400).json({ error: 'Título, responsable y rol son obligatorios.' });
    }
    const task = store.createTask({
      title: String(title),
      description: String(description || ''),
      assigneeId: String(assigneeId),
      assignedRole,
      priority: priority || 'alta',
      dueMinutes: Number(dueMinutes) || 10,
      creatorId: creatorId ? String(creatorId) : undefined,
    });
    broadcastSnapshot();
    res.status(201).json(task);
  });

  app.patch('/api/tasks/:id', (req, res) => {
    const result = store.updateTask(req.params.id, req.body ?? {});
    if (!result.ok) return res.status(400).json({ error: result.error });
    broadcastSnapshot();
    res.json(result.task);
  });

  app.post('/api/conflicts', (req, res) => {
    const { title, description, complexity, affectedTaskId, delayImpactMinutes } = req.body ?? {};
    if (!title || !description) {
      return res.status(400).json({ error: 'Título y descripción del conflicto son obligatorios.' });
    }
    const conflict = store.injectConflict({
      title: String(title),
      description: String(description),
      complexity: complexity || 'media',
      affectedTaskId: affectedTaskId ? String(affectedTaskId) : undefined,
      delayImpactMinutes: delayImpactMinutes ? Number(delayImpactMinutes) : undefined,
    });
    broadcastSnapshot();
    res.status(201).json(conflict);
  });

  app.post('/api/conflicts/:id/resolve', (req, res) => {
    const { playerId, optionId, notes } = req.body ?? {};
    if (!playerId || !optionId) {
      return res.status(400).json({ error: 'Jugador y opción de resolución requeridos.' });
    }
    const result = store.resolveConflict(req.params.id, String(playerId), String(optionId), notes);
    if (!result.ok) return res.status(400).json({ error: result.error });
    broadcastSnapshot();
    res.json(result);
  });

  app.post('/api/messages', (req, res) => {
    const { room, senderId, senderName, senderRole, text, kind } = req.body ?? {};
    if (!text || !String(text).trim()) {
      return res.status(400).json({ error: 'El mensaje no puede estar vacío.' });
    }
    const msg = store.addMessage({
      room: (room || 'lobby') as RoomId | 'global',
      senderId: String(senderId || 'anon'),
      senderName: String(senderName || 'Participante'),
      senderRole: (senderRole || 'player') as UserRole,
      text: String(text),
      kind,
    });
    broadcastSnapshot();
    res.status(201).json(msg);
  });

  app.post('/api/calendar', (req, res) => {
    const { title, type, scheduledFor, responsibleId, reminderMinutesBefore } = req.body ?? {};
    if (!title || !scheduledFor || !responsibleId) {
      return res.status(400).json({ error: 'Título, fecha/hora y responsable son obligatorios.' });
    }
    const item = store.addCalendarActivity({
      title: String(title),
      type: type || 'tarea',
      scheduledFor: String(scheduledFor),
      responsibleId: String(responsibleId),
      reminderMinutesBefore: Number(reminderMinutesBefore) || 10,
    });
    broadcastSnapshot();
    res.status(201).json(item);
  });

  app.patch('/api/calendar/:id', (req, res) => {
    const updated = store.updateCalendarStatus(req.params.id, req.body?.status);
    if (!updated) return res.status(404).json({ error: 'Actividad no encontrada.' });
    broadcastSnapshot();
    res.json(updated);
  });

  app.post('/api/feedback', (req, res) => {
    const { playerId, coachName, note, competency, rating } = req.body ?? {};
    if (!playerId || !note) {
      return res.status(400).json({ error: 'Jugador y nota de retroalimentación son obligatorios.' });
    }
    const entry = store.addCoachFeedback({
      playerId: String(playerId),
      coachName: String(coachName || 'Lucía Vega'),
      note: String(note),
      competency: competency || 'liderazgo',
      rating: Number(rating) || 75,
    });
    if (!entry) return res.status(404).json({ error: 'Jugador no encontrado.' });
    broadcastSnapshot();
    res.status(201).json(entry);
  });

  app.post('/api/convivencia', (req, res) => {
    const { title, category, initiatorId } = req.body ?? {};
    if (!title || !initiatorId) {
      return res.status(400).json({ error: 'Título e iniciador son obligatorios.' });
    }
    const ev = store.triggerConvivencia({
      title: String(title),
      category: category || 'pausa_activa',
      initiatorId: String(initiatorId),
    });
    broadcastSnapshot();
    res.status(201).json(ev);
  });

  app.post('/api/minigame/start', (_req, res) => {
    const mg = store.startMinigameRound();
    broadcastSnapshot();
    res.json(mg);
  });

  app.post('/api/minigame/claim', (req, res) => {
    const { nodeId, playerId } = req.body ?? {};
    if (!nodeId || !playerId) {
      return res.status(400).json({ error: 'Nodo y jugador requeridos.' });
    }
    const result = store.claimMinigameNode(String(nodeId), String(playerId));
    broadcastSnapshot();
    res.json(result);
  });

  app.get('/api/reports/export', (_req, res) => {
    const snap = store.getSnapshot();
    const ranking = rankPotentialLeaders(
      snap.players,
      snap.tasks,
      snap.conflicts,
      snap.activeSession.stressIndex
    );
    const delayMetrics = computeDelayMetrics(snap.tasks, snap.conflicts);
    res.json({
      generatedAt: new Date().toISOString(),
      platform: 'Consultora Impulsa',
      session: snap.activeSession,
      leadershipRanking: ranking,
      delayPrevention: delayMetrics,
      coachFeedbackCount: snap.feedback.length,
    });
  });

  // Vite dev middleware vs static production serving
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT || 3000);
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Consultora Impulsa running on http://localhost:${PORT}`);
  });
}

bootstrap();
