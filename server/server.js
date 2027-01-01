import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { WebSocketServer, WebSocket } from 'ws';

const thisDir = path.dirname(fileURLToPath(import.meta.url));
const defaultRoot = path.resolve(thisDir, '..');
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon'
};

export function startServer({ port = Number(process.env.PORT || 3000), host = process.env.HOST || '0.0.0.0', staticRoot = defaultRoot } = {}) {
  const root = path.resolve(staticRoot);
  const players = new Map();

  const server = http.createServer((request, response) => {
    let pathname;
    try {
      pathname = decodeURIComponent(new URL(request.url || '/', 'http://localhost').pathname);
    } catch {
      response.writeHead(400);
      response.end('Bad request');
      return;
    }

    if (pathname === '/health') {
      response.writeHead(200, { 'content-type': 'application/json; charset=utf-8' });
      response.end(JSON.stringify({ ok: true, game: 'VECTOR ARENA', players: players.size }));
      return;
    }

    if (pathname === '/') pathname = '/index.html';
    const filePath = path.resolve(root, '.' + pathname);
    const relative = path.relative(root, filePath);
    if (relative.startsWith('..') || path.isAbsolute(relative)) {
      response.writeHead(403);
      response.end('Forbidden');
      return;
    }

    fs.readFile(filePath, (error, data) => {
      if (error) {
        response.writeHead(error.code === 'ENOENT' ? 404 : 500);
        response.end(error.code === 'ENOENT' ? 'Not found' : 'Server error');
        return;
      }
      response.writeHead(200, {
        'content-type': mime[path.extname(filePath)] || 'application/octet-stream',
        'cache-control': 'no-cache',
        'x-content-type-options': 'nosniff'
      });
      response.end(data);
    });
  });

  const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 4096 });
  const snapshot = () => Array.from(players.values()).map((player) => ({ ...player }));

  function broadcast(packet, except = null) {
    const data = JSON.stringify(packet);
    for (const client of wss.clients) {
      if (client !== except && client.readyState === WebSocket.OPEN) client.send(data);
    }
  }

  wss.on('connection', (ws) => {
    const id = randomUUID();
    players.set(id, { id, name: 'Ranger', x: 0, y: 1.65, z: 0, yaw: 0 });
    ws.send(JSON.stringify({ type: 'welcome', id, players: snapshot() }));
    broadcast({ type: 'snapshot', players: snapshot() }, ws);

    ws.on('message', (raw) => {
      let message;
      try { message = JSON.parse(raw.toString()); } catch { return; }
      const current = players.get(id);
      if (!current || !message || typeof message !== 'object') return;

      if (message.type === 'hello') {
        const name = String(message.name || 'Ranger').replace(/[^a-zA-Z0-9 _-]/g, '').slice(0, 16);
        current.name = name || 'Ranger';
      }

      if (message.type === 'update') {
        const finite = (value, fallback, min, max) => {
          const number = Number(value);
          return Number.isFinite(number) ? Math.min(max, Math.max(min, number)) : fallback;
        };
        current.x = finite(message.x, current.x, -23, 23);
        current.y = finite(message.y, current.y, 0, 8);
        current.z = finite(message.z, current.z, -23, 23);
        current.yaw = finite(message.yaw, current.yaw, -100, 100);
        if (typeof message.name === 'string') {
          current.name = message.name.replace(/[^a-zA-Z0-9 _-]/g, '').slice(0, 16) || 'Ranger';
        }
      }
    });

    ws.on('close', () => {
      players.delete(id);
      broadcast({ type: 'snapshot', players: snapshot() });
    });
    ws.on('error', () => players.delete(id));
  });

  const heartbeat = setInterval(() => broadcast({ type: 'snapshot', players: snapshot() }), 150);
  heartbeat.unref?.();

  server.listen(port, host, () => {
    const address = server.address();
    console.log('VECTOR ARENA server listening on ' + host + ':' + (address && typeof address === 'object' ? address.port : port));
  });

  return {
    server,
    wss,
    close() {
      clearInterval(heartbeat);
      for (const client of wss.clients) client.close();
      wss.close();
      if (server.listening) server.close();
    }
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  startServer();
}
