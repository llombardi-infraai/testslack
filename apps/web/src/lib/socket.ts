import { io, type Socket } from 'socket.io-client';
import { getToken } from './api';

export const WS_URL = process.env.NEXT_PUBLIC_WS_URL ?? 'http://localhost:8787';

let socket: Socket | null = null;

export function getSocket() {
  if (socket) return socket;
  socket = io(WS_URL, {
    autoConnect: false,
    auth: () => ({ token: getToken() }),
  });
  return socket;
}

export function resetSocket() {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
}
