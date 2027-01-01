import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { WebSocketServer, WebSocket } from 'ws';

const thisDir = path.dirname(fileURLToPath(import.meta.url));
const defaultRoot = path.resolve(thisDir, '..');
const MATCH_LENGTH = 300;
const CAPTURE_SECONDS = 12;
const ZONE_DEFINITIONS = [
  { id: 'A', x: -14, z: -8 },
  { id: 'B', x: 0, z: -8 },
  { id: 'C', x: 14, z: -8 }
];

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
  const points = ZONE_DEFINITIONS.map((zone) => ({
    ...zone,
    owner: 'NEUTRAL',
    captureTeam: null,
    progress: 0,
    contested: false
  }));

  const game = {
    status: 'waiting',
    timeRemaining: MATCH_LENGTH,
    scores: { BLUE: 0, RED: 0 },
    winner: null,
    matchNumber: 1
  };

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

  function teamCounts() {
    const counts = { BLUE: 0, RED: 0 };
    for (const player of players.values()) counts[player.team]++;
    return counts;
  }

  function snapshot() {
    return Array.from(players.values()).map((player) => ({
      id: player.id,
      name: player.name,
      team: player.team,
      x: player.x,
      y: player.y,
      z: player.z,
      yaw: player.yaw,
      points: player.points
    }));
  }

  function publicState() {
    return {
      status: game.status,
      timeRemaining: game.timeRemaining,
      scores: { ...game.scores },
      winner: game.winner,
      matchNumber: game.matchNumber,
      points: points.map((point) => ({
        id: point.id,
        owner: point.owner,
        captureTeam: point.captureTeam,
        progress: point.progress,
        contested: point.contested
      })),
      players: snapshot()
    };
  }

  function sendState() {
    const packet = JSON.stringify({ type: 'state', ...publicState() });
    for (const client of wss.clients) {
      if (client.readyState === WebSocket.OPEN) client.send(packet);
    }
  }

  function assignTeam() {
    const counts = teamCounts();
    return counts.BLUE <= counts.RED ? 'BLUE' : 'RED';
  }

  function resetMatch() {
    game.status = players.size >= 2 ? 'active' : 'waiting';
    game.timeRemaining = MATCH_LENGTH;
    game.scores = { BLUE: 0, RED: 0 };
    game.winner = null;
    game.matchNumber++;
    for (const point of points) {
      point.owner = 'NEUTRAL';
      point.captureTeam = null;
      point.progress = 0;
      point.contested = false;
    }
  }

  wss.on('connection', (ws) => {
    if (players.size >= 32) {
      ws.close(1013, 'Server is full');
      return;
    }

    const id = randomUUID();
    const team = assignTeam();
    const spawnX = team === 'BLUE' ? -18 : 18;
    const player = {
      id,
      name: 'RANGER',
      team,
      x: spawnX,
      y: 1.65,
      z: 16,
      yaw: team === 'BLUE' ? 0.25 : -0.25,
      points: 0
    };
    players.set(id, player);

    ws.send(JSON.stringify({ type: 'welcome', id, team, players: snapshot(), state: publicState() }));
    sendState();

    ws.on('message', (raw) => {
      let message;
      try { message = JSON.parse(raw.toString()); } catch { return; }
      const current = players.get(id);
      if (!current || !message || typeof message !== 'object') return;

      if (message.type === 'hello') {
        const name = String(message.name || 'RANGER').replace(/[^a-zA-Z0-9 _-]/g, '').slice(0, 16);
        current.name = name || 'RANGER';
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
          current.name = message.name.replace(/[^a-zA-Z0-9 _-]/g, '').slice(0, 16) || 'RANGER';
        }
      }
    });

    ws.on('close', () => {
      players.delete(id);
      sendState();
    });
    ws.on('error', () => {
      players.delete(id);
      sendState();
    });
  });

  let elapsed = 0;
  let broadcastElapsed = 0;
  const tickMs = 100;
  const timer = setInterval(() => {
    const dt = tickMs / 1000;

    if (game.status === 'waiting') {
      if (players.size >= 2) game.status = 'active';
    } else if (game.status === 'active') {
      if (players.size < 2) {
        game.status = 'waiting';
      } else {
      game.timeRemaining = Math.max(0, game.timeRemaining - dt);

      for (const point of points) {
        const nearby = Array.from(players.values()).filter((player) => {
          const dx = player.x - point.x;
          const dz = player.z - point.z;
          return dx * dx + dz * dz <= 4.5 * 4.5;
        });

        const blueCount = nearby.filter((player) => player.team === 'BLUE').length;
        const redCount = nearby.filter((player) => player.team === 'RED').length;
        point.contested = blueCount > 0 && redCount > 0;

        if (point.contested) continue;

        const presentTeam = blueCount > 0 ? 'BLUE' : redCount > 0 ? 'RED' : null;
        if (presentTeam) {
          if (point.owner === presentTeam) {
            point.progress = 0;
            point.captureTeam = null;
            game.scores[presentTeam] += dt;
            for (const player of nearby) {
              if (player.team === presentTeam) player.points += dt;
            }
          } else {
            if (point.captureTeam !== presentTeam) {
              point.captureTeam = presentTeam;
              point.progress = 0;
            }
            point.progress = Math.min(1, point.progress + dt / CAPTURE_SECONDS);
            if (point.progress >= 1) {
              point.owner = presentTeam;
              point.captureTeam = null;
              point.progress = 0;
              const capturers = nearby.filter((player) => player.team === presentTeam);
              capturers.forEach((player) => { player.points += 25; });
            }
          }
        } else if (point.progress > 0) {
          point.progress = Math.max(0, point.progress - dt / 18);
          if (point.progress === 0) point.captureTeam = null;
        }

        if (point.owner !== 'NEUTRAL' && !presentTeam) {
          game.scores[point.owner] += dt;
        }
      }

      if (game.timeRemaining <= 0) {
        game.status = 'ended';
        game.winner = game.scores.BLUE > game.scores.RED ? 'BLUE' :
          game.scores.RED > game.scores.BLUE ? 'RED' : 'DRAW';
        elapsed = 0;
      }
      }
    } else if (game.status === 'ended') {
      elapsed += dt;
      if (elapsed >= 10) {
        elapsed = 0;
        resetMatch();
      }
    }

    broadcastElapsed += dt;
    if (broadcastElapsed >= 0.2) {
      broadcastElapsed = 0;
      sendState();
    }
  }, tickMs);
  timer.unref?.();

  server.listen(port, host, () => {
    const address = server.address();
    console.log('VECTOR ARENA server listening on ' + host + ':' + (address && typeof address === 'object' ? address.port : port));
  });

  return {
    server,
    wss,
    close() {
      clearInterval(timer);
      for (const client of wss.clients) client.close();
      wss.close();
      if (server.listening) server.close();
    }
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  startServer();
}
