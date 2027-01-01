import { io, Socket } from 'socket.io-client';

const SERVER_URL = import.meta.env.VITE_SERVER_URL || window.location.origin;

export const socket: Socket = io(SERVER_URL, {
  autoConnect: true,
  transports: ['websocket', 'polling'],
  reconnection: true,
  reconnectionAttempts: Infinity,
  reconnectionDelay: 1000,
});

const TOKEN_KEY = 'uno_arcade_session_token';
const ROOM_KEY = 'uno_arcade_room_code';

export function getSessionToken(): string {
  let token = sessionStorage.getItem(TOKEN_KEY);
  if (!token) {
    token = `tok_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
    sessionStorage.setItem(TOKEN_KEY, token);
  }
  return token;
}

export function saveActiveRoom(roomCode: string | null): void {
  if (roomCode) {
    sessionStorage.setItem(ROOM_KEY, roomCode);
  } else {
    sessionStorage.removeItem(ROOM_KEY);
  }
}

export function getSavedRoom(): string | null {
  return sessionStorage.getItem(ROOM_KEY);
}
