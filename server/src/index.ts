import express from 'express';
import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import { Server, Socket } from 'socket.io';
import { GameRoom } from './gameRoom.js';
import { CardColor, ChatMessage, GameEffectEvent, ReactionEvent, RoomSettings } from './types.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3001);
const HOST = '0.0.0.0';

const app = express();
app.use(cors({ origin: true, credentials: true }));
app.use(express.json());

const rooms = new Map<string, GameRoom>();
const socketMeta = new Map<string, { roomCode: string; playerId: string }>();
const disconnectTimers = new Map<string, NodeJS.Timeout>();

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return rooms.has(code) ? generateRoomCode() : code;
}

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: true,
    methods: ['GET', 'POST'],
    credentials: true,
  },
  pingInterval: 10000,
  pingTimeout: 20000,
});

function broadcastRoomState(room: GameRoom): void {
  for (const p of room.players) {
    if (p.connected && p.socketId) {
      io.to(p.socketId).emit('room:state', room.getStateForPlayer(p.id));
    }
  }
}

function broadcastEffect(room: GameRoom, event: GameEffectEvent): void {
  io.to(room.roomCode).emit('game:event', event);
}

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, rooms: rooms.size });
});

app.get('/api/room/:code', (req, res) => {
  const code = req.params.code.toUpperCase();
  const room = rooms.get(code);
  if (!room) {
    res.status(404).json({ exists: false });
    return;
  }
  res.json({
    exists: true,
    phase: room.phase,
    playerCount: room.players.length,
    mode: room.settings.mode,
  });
});

// Serve built client in production if present
const clientDist = path.resolve(__dirname, '../../client/dist');
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/socket.io') || req.path.startsWith('/api')) {
      next();
      return;
    }
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

io.on('connection', (socket: Socket) => {
  socket.on(
    'room:create',
    (
      payload: { playerName: string; avatar: string; avatarColor: string; sessionToken?: string },
      cb?: (res: Record<string, unknown>) => void
    ) => {
      const roomCode = generateRoomCode();
      const room = new GameRoom(roomCode, {
        onStateChange: broadcastRoomState,
        onEffect: broadcastEffect,
      });
      rooms.set(roomCode, room);

      const token = payload.sessionToken || `tok_${Math.random().toString(36).slice(2, 12)}`;
      const added = room.addPlayer(
        socket.id,
        payload.playerName,
        payload.avatar,
        payload.avatarColor,
        token
      );
      if (!added.ok) {
        cb?.({ ok: false, error: added.error });
        return;
      }

      socket.join(roomCode);
      socketMeta.set(socket.id, { roomCode, playerId: added.player.id });
      cb?.({
        ok: true,
        roomCode,
        playerId: added.player.id,
        sessionToken: token,
      });
      broadcastRoomState(room);
    }
  );

  socket.on(
    'room:join',
    (
      payload: {
        roomCode: string;
        playerName: string;
        avatar: string;
        avatarColor: string;
        sessionToken?: string;
      },
      cb?: (res: Record<string, unknown>) => void
    ) => {
      const code = (payload.roomCode || '').trim().toUpperCase();
      const room = rooms.get(code);
      if (!room) {
        cb?.({ ok: false, error: 'Room not found. Check the code and try again.' });
        return;
      }

      // Check if reconnecting with existing sessionToken
      if (payload.sessionToken) {
        const existing = room.reconnectPlayer(payload.sessionToken, socket.id);
        if (existing) {
          const timer = disconnectTimers.get(existing.id);
          if (timer) {
            clearTimeout(timer);
            disconnectTimers.delete(existing.id);
          }
          socket.join(code);
          socketMeta.set(socket.id, { roomCode: code, playerId: existing.id });
          cb?.({
            ok: true,
            roomCode: code,
            playerId: existing.id,
            sessionToken: payload.sessionToken,
          });
          broadcastRoomState(room);
          return;
        }
      }

      const token = payload.sessionToken || `tok_${Math.random().toString(36).slice(2, 12)}`;
      const added = room.addPlayer(
        socket.id,
        payload.playerName,
        payload.avatar,
        payload.avatarColor,
        token
      );
      if (!added.ok) {
        cb?.({ ok: false, error: added.error });
        return;
      }

      socket.join(code);
      socketMeta.set(socket.id, { roomCode: code, playerId: added.player.id });
      cb?.({
        ok: true,
        roomCode: code,
        playerId: added.player.id,
        sessionToken: token,
      });
      broadcastRoomState(room);
    }
  );

  socket.on(
    'room:reconnect',
    (
      payload: { roomCode: string; sessionToken: string },
      cb?: (res: Record<string, unknown>) => void
    ) => {
      const code = (payload.roomCode || '').trim().toUpperCase();
      const room = rooms.get(code);
      if (!room) {
        cb?.({ ok: false, error: 'Room expired.' });
        return;
      }
      const existing = room.reconnectPlayer(payload.sessionToken, socket.id);
      if (!existing) {
        cb?.({ ok: false, error: 'Session not found in room.' });
        return;
      }
      const timer = disconnectTimers.get(existing.id);
      if (timer) {
        clearTimeout(timer);
        disconnectTimers.delete(existing.id);
      }
      socket.join(code);
      socketMeta.set(socket.id, { roomCode: code, playerId: existing.id });
      cb?.({ ok: true, roomCode: code, playerId: existing.id });
      broadcastRoomState(room);
    }
  );

  socket.on('room:leave', () => {
    const meta = socketMeta.get(socket.id);
    if (!meta) return;
    const room = rooms.get(meta.roomCode);
    socket.leave(meta.roomCode);
    socketMeta.delete(socket.id);
    if (!room) return;
    room.removePlayer(meta.playerId);
    if (room.players.length === 0) {
      room.destroy();
      rooms.delete(meta.roomCode);
    }
  });

  socket.on('room:updateSettings', (payload: { settings: Partial<RoomSettings> }) => {
    const meta = socketMeta.get(socket.id);
    if (!meta) return;
    const room = rooms.get(meta.roomCode);
    room?.updateSettings(meta.playerId, payload.settings);
  });

  socket.on('room:swapSeat', (payload?: { targetPlayerId?: string }) => {
    const meta = socketMeta.get(socket.id);
    if (!meta) return;
    const room = rooms.get(meta.roomCode);
    room?.swapSeatsInLobby(meta.playerId, payload?.targetPlayerId);
  });

  socket.on('game:start', (cb?: (res: Record<string, unknown>) => void) => {
    const meta = socketMeta.get(socket.id);
    if (!meta) return;
    const room = rooms.get(meta.roomCode);
    if (!room) return;
    const res = room.startGame(meta.playerId);
    cb?.(res);
  });

  socket.on('game:rematch', (cb?: (res: Record<string, unknown>) => void) => {
    const meta = socketMeta.get(socket.id);
    if (!meta) return;
    const room = rooms.get(meta.roomCode);
    if (!room) return;
    const res = room.rematch(meta.playerId);
    cb?.(res);
  });

  socket.on(
    'game:playCard',
    (
      payload: { cardId: string; chosenColor?: CardColor; discardAll?: boolean },
      cb?: (res: Record<string, unknown>) => void
    ) => {
      const meta = socketMeta.get(socket.id);
      if (!meta) return;
      const room = rooms.get(meta.roomCode);
      if (!room) return;
      const res = room.playCard(
        meta.playerId,
        payload.cardId,
        payload.chosenColor,
        Boolean(payload.discardAll)
      );
      if (!res.ok) socket.emit('room:error', { message: res.error });
      cb?.(res);
    }
  );

  socket.on('game:drawCard', (cb?: (res: Record<string, unknown>) => void) => {
    const meta = socketMeta.get(socket.id);
    if (!meta) return;
    const room = rooms.get(meta.roomCode);
    if (!room) return;
    const res = room.drawCard(meta.playerId);
    if (!res.ok) socket.emit('room:error', { message: res.error });
    cb?.(res);
  });

  socket.on(
    'game:playDrawnCard',
    (
      payload: { play: boolean; chosenColor?: CardColor },
      cb?: (res: Record<string, unknown>) => void
    ) => {
      const meta = socketMeta.get(socket.id);
      if (!meta) return;
      const room = rooms.get(meta.roomCode);
      if (!room) return;
      const res = room.playDrawnCard(meta.playerId, payload.play, payload.chosenColor);
      if (!res.ok) socket.emit('room:error', { message: res.error });
      cb?.(res);
    }
  );

  socket.on('game:callUno', () => {
    const meta = socketMeta.get(socket.id);
    if (!meta) return;
    const room = rooms.get(meta.roomCode);
    room?.callUno(meta.playerId);
  });

  socket.on('game:catchUno', (payload: { targetPlayerId: string }) => {
    const meta = socketMeta.get(socket.id);
    if (!meta) return;
    const room = rooms.get(meta.roomCode);
    const res = room?.catchUno(meta.playerId, payload.targetPlayerId);
    if (res && !res.ok) socket.emit('room:error', { message: res.error });
  });

  socket.on('game:respondChallenge', (payload: { challenge: boolean }) => {
    const meta = socketMeta.get(socket.id);
    if (!meta) return;
    const room = rooms.get(meta.roomCode);
    const res = room?.respondChallenge(meta.playerId, payload.challenge);
    if (res && !res.ok) socket.emit('room:error', { message: res.error });
  });

  socket.on('game:chooseSwapTarget', (payload: { targetPlayerId: string }) => {
    const meta = socketMeta.get(socket.id);
    if (!meta) return;
    const room = rooms.get(meta.roomCode);
    const res = room?.chooseSwapTarget(meta.playerId, payload.targetPlayerId);
    if (res && !res.ok) socket.emit('room:error', { message: res.error });
  });

  socket.on('social:reaction', (payload: { content: string }) => {
    const meta = socketMeta.get(socket.id);
    if (!meta) return;
    const room = rooms.get(meta.roomCode);
    const player = room?.players.find((p) => p.id === meta.playerId);
    if (!room || !player) return;
    const evt: ReactionEvent = {
      id: `rx_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      playerId: player.id,
      playerName: player.name,
      content: (payload.content || '').slice(0, 24),
      timestamp: Date.now(),
    };
    io.to(room.roomCode).emit('social:reaction', evt);
  });

  socket.on('social:chat', (payload: { message: string }) => {
    const meta = socketMeta.get(socket.id);
    if (!meta) return;
    const room = rooms.get(meta.roomCode);
    const player = room?.players.find((p) => p.id === meta.playerId);
    if (!room || !player) return;
    const msgText = (payload.message || '').trim().slice(0, 200);
    if (!msgText) return;
    const msg: ChatMessage = {
      id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      playerId: player.id,
      playerName: player.name,
      avatar: player.avatar,
      avatarColor: player.avatarColor,
      message: msgText,
      timestamp: Date.now(),
    };
    io.to(room.roomCode).emit('social:chat', msg);
  });

  socket.on('disconnect', () => {
    const meta = socketMeta.get(socket.id);
    if (!meta) return;
    socketMeta.delete(socket.id);
    const room = rooms.get(meta.roomCode);
    if (!room) return;

    const player = room.markDisconnected(socket.id);
    if (!player) return;

    // Grace period: in lobby remove after 45s; in game keep seat for 10 mins for reconnect
    const graceMs = room.phase === 'lobby' ? 45_000 : 600_000;
    const timer = setTimeout(() => {
      disconnectTimers.delete(player.id);
      const r = rooms.get(meta.roomCode);
      if (!r) return;
      const p = r.players.find((x) => x.id === player.id);
      if (p && !p.connected) {
        r.removePlayer(player.id);
        if (r.players.length === 0) {
          r.destroy();
          rooms.delete(meta.roomCode);
        }
      }
    }, graceMs);
    disconnectTimers.set(player.id, timer);
  });
});

server.listen(PORT, HOST, () => {
  console.log(`UNO! Arcade server listening on http://${HOST}:${PORT}`);
});
