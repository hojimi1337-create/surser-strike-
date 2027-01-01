import * as THREE from 'three';

const $ = (id) => document.getElementById(id);
const desktopMode = new URLSearchParams(location.search).has('desktop');
const canvas = $('gameCanvas');
const menu = $('menu');
const gameHud = $('gameHud');
const matchHud = $('matchHud');
const settingsPanel = $('settingsPanel');
const scoreboard = $('scoreboard');
const toast = $('toast');

let scene, camera, renderer, clock;
let playing = false;
let selectedMode = 'control';
let socket = null;
let localPlayerId = null;
let localTeam = 'BLUE';
let personalScore = 0;
let fpsFrames = 0, fpsTimer = 0;
let lastNetworkSend = 0;
let toastTimer = 0, statusTimer = 0;
let effectsEnabled = true, shadowsEnabled = true;
let renderScale = 0.85, fov = 90, showFps = true;
let yaw = 0, pitch = 0, verticalVelocity = 0, grounded = true;
let lastSnapshot = null;
const keys = Object.create(null);
const remotePlayers = new Map();
const objectives = new Map();
const keysHeld = new Set();
const player = { position: new THREE.Vector3(0, 1.65, 14), speed: 7.5, name: 'RANGER' };

const TEAM = {
  BLUE: { color: 0x49b6ff, css: '#49b6ff', label: 'BLUE TEAM' },
  RED: { color: 0xff6576, css: '#ff6576', label: 'RED TEAM' },
  NEUTRAL: { color: 0xb7f35c, css: '#b7f35c', label: 'NEUTRAL' }
};

const materials = {
  floor: new THREE.MeshStandardMaterial({ color: 0x18232a, roughness: 0.94 }),
  wall: new THREE.MeshStandardMaterial({ color: 0x29363a, roughness: 0.82 }),
  dark: new THREE.MeshStandardMaterial({ color: 0x10191d, roughness: 0.8 }),
  accent: new THREE.MeshStandardMaterial({ color: 0xb7f35c, emissive: 0x355d16, emissiveIntensity: 0.7 }),
  blue: new THREE.MeshStandardMaterial({ color: 0x49b6ff, emissive: 0x123c60, emissiveIntensity: 0.6 }),
  red: new THREE.MeshStandardMaterial({ color: 0xff6576, emissive: 0x5c1822, emissiveIntensity: 0.6 })
};

function showToast(message) {
  toast.textContent = message;
  toast.classList.remove('hidden');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.add('hidden'), 2800);
}

function showStatus(message) {
  const element = $('statusMessage');
  element.textContent = message;
  element.style.opacity = '1';
  window.clearTimeout(statusTimer);
  statusTimer = window.setTimeout(() => { element.style.opacity = '0'; }, 1400);
}

function makeBox(x, y, z, sx, sy, sz, material, cast = true) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), material);
  mesh.position.set(x, y, z);
  mesh.castShadow = cast;
  mesh.receiveShadow = true;
  scene.add(mesh);
  return mesh;
}

function makeLabel(text, color) {
  const element = document.createElement('canvas');
  element.width = 256;
  element.height = 96;
  const context = element.getContext('2d');
  context.clearRect(0, 0, element.width, element.height);
  context.fillStyle = 'rgba(5,10,14,.72)';
  context.beginPath();
  context.roundRect(10, 9, 236, 78, 16);
  context.fill();
  context.strokeStyle = color;
  context.lineWidth = 4;
  context.stroke();
  context.fillStyle = '#f1f7fa';
  context.font = 'bold 48px Arial';
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.fillText(text, 128, 50);
  const texture = new THREE.CanvasTexture(element);
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false }));
  sprite.scale.set(4.2, 1.55, 1);
  return sprite;
}

function createObjective(id, x, z) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);

  const pad = new THREE.Mesh(
    new THREE.CylinderGeometry(3.35, 3.35, 0.12, 48),
    new THREE.MeshStandardMaterial({ color: 0x26343b, roughness: 0.7, metalness: 0.2 })
  );
  pad.position.y = 0.08;
  pad.receiveShadow = true;
  group.add(pad);

  const ringMaterial = new THREE.MeshBasicMaterial({ color: TEAM.NEUTRAL.color, transparent: true, opacity: 0.92 });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(3.25, 0.095, 10, 56), ringMaterial);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.22;
  group.add(ring);

  const beamMaterial = new THREE.MeshBasicMaterial({ color: TEAM.NEUTRAL.color, transparent: true, opacity: 0.17, depthWrite: false });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.82, 6.3, 16, 1, true), beamMaterial);
  beam.position.y = 3.25;
  group.add(beam);

  const label = makeLabel(id, TEAM.NEUTRAL.css);
  label.position.y = 7.2;
  group.add(label);

  const center = new THREE.Mesh(
    new THREE.CylinderGeometry(0.48, 0.48, 0.24, 20),
    new THREE.MeshStandardMaterial({ color: 0x1c2a30, metalness: 0.7, roughness: 0.3 })
  );
  center.position.y = 0.28;
  group.add(center);

  scene.add(group);
  objectives.set(id, { group, ring, beam, center, label, owner: 'NEUTRAL', progress: 0, captureTeam: null, labelOwner: 'NEUTRAL', x, z });
}

function buildArena() {
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), materials.floor);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  const grid = new THREE.GridHelper(90, 45, 0x607a66, 0x2d4140);
  grid.position.y = 0.015;
  if (Array.isArray(grid.material)) grid.material.forEach((m) => { m.transparent = true; m.opacity = 0.2; });
  else { grid.material.transparent = true; grid.material.opacity = 0.2; }
  scene.add(grid);

  makeBox(0, 2, -24, 50, 4, 1, materials.wall);
  makeBox(0, 2, 24, 50, 4, 1, materials.wall);
  makeBox(-24, 2, 0, 1, 4, 48, materials.wall);
  makeBox(24, 2, 0, 1, 4, 48, materials.wall);

  const cover = [
    [-9, 1, -8, 5, 2, 2], [8, 1.2, -9, 3, 2.4, 5],
    [-13, 1.4, 7, 3, 2.8, 4], [12, 1, 8, 5, 2, 2],
    [0, 1.1, -15, 6, 2.2, 2], [0, 1, 5, 3, 2, 3],
    [-17, 1, -14, 3, 2, 3], [17, 1, -14, 3, 2, 3],
    [-5, 1.2, 12, 2, 2.4, 5], [6, 1, 13, 4, 2, 2]
  ];
  cover.forEach((c, i) => makeBox(c[0], c[1], c[2], c[3], c[4], c[5], i % 2 ? materials.dark : materials.wall));

  for (let i = 0; i < 9; i++) {
    makeBox(-21 + i * 5.25, 2.15, -22, 0.35, 4.3, 0.35, materials.accent, false);
  }

  createObjective('A', -14, -8);
  createObjective('B', 0, -8);
  createObjective('C', 14, -8);
}

function init() {
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b1217);
  scene.fog = new THREE.Fog(0x0b1217, 30, 78);

  camera = new THREE.PerspectiveCamera(fov, window.innerWidth / window.innerHeight, 0.1, 160);
  camera.rotation.order = 'YXZ';
  camera.position.copy(player.position);

  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5) * renderScale);
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.shadowMap.enabled = shadowsEnabled;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;

  scene.add(new THREE.HemisphereLight(0xc9e6ed, 0x1b2520, 1.65));
  const sun = new THREE.DirectionalLight(0xd8f3c4, 2.2);
  sun.position.set(-12, 25, 10);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  sun.shadow.camera.left = -35;
  sun.shadow.camera.right = 35;
  sun.shadow.camera.top = 35;
  sun.shadow.camera.bottom = -35;
  scene.add(sun);

  buildArena();
  clock = new THREE.Clock();
  window.addEventListener('resize', onResize);
  renderer.setAnimationLoop(animate);
}

function onResize() {
  if (!renderer || !camera) return;
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  applyRenderScale();
}

function applyRenderScale() {
  if (renderer) renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5) * renderScale);
}

function applySettings() {
  camera.fov = fov;
  camera.updateProjectionMatrix();
  renderer.shadowMap.enabled = shadowsEnabled;
  renderer.shadowMap.needsUpdate = true;
  materials.accent.emissiveIntensity = effectsEnabled ? 0.7 : 0;
  objectives.forEach((objective) => {
    objective.beam.visible = effectsEnabled;
  });
  applyRenderScale();
}

function setPreset(preset) {
  const presets = {
    low: { scale: 0.6, shadows: false, effects: false },
    balanced: { scale: 0.85, shadows: true, effects: true },
    high: { scale: 1, shadows: true, effects: true },
    ultra: { scale: 1, shadows: true, effects: true }
  };
  const config = presets[preset] || presets.balanced;
  renderScale = config.scale;
  shadowsEnabled = config.shadows;
  effectsEnabled = config.effects;
  $('renderScale').value = String(Math.round(renderScale * 100));
  $('renderScaleValue').value = Math.round(renderScale * 100) + '%';
  $('shadowsToggle').checked = shadowsEnabled;
  $('effectsToggle').checked = effectsEnabled;
  applySettings();
}

function updateTeamUI() {
  const info = TEAM[localTeam] || TEAM.BLUE;
  $('teamName').textContent = info.label;
  $('teamDot').style.background = info.css;
  $('teamDot').style.boxShadow = '0 0 12px ' + info.css;
  $('playerNameHud').textContent = player.name.toUpperCase();
}

function formatTime(seconds) {
  const value = Math.max(0, Math.floor(seconds || 0));
  return String(Math.floor(value / 60)).padStart(2, '0') + ':' + String(value % 60).padStart(2, '0');
}

function updateObjectiveVisuals(points) {
  for (const point of points || []) {
    const visual = objectives.get(point.id);
    if (!visual) continue;
    const owner = TEAM[point.owner] || TEAM.NEUTRAL;
    const capture = TEAM[point.captureTeam] || owner;
    visual.owner = point.owner || 'NEUTRAL';
    visual.progress = Number(point.progress) || 0;
    visual.ring.material.color.setHex(owner.color);
    visual.beam.material.color.setHex(owner.color);
    visual.center.material.color.setHex(owner.color);
    if (visual.labelOwner !== visual.owner) {
      visual.label.material.map?.dispose();
      visual.label.material.map = createLabelTexture(point.id, owner.css);
      visual.label.material.needsUpdate = true;
      visual.labelOwner = visual.owner;
    }
    if (point.captureTeam && point.progress > 0) {
      visual.ring.material.color.setHex(capture.color);
      visual.ring.scale.setScalar(1 + Math.min(0.22, visual.progress * 0.22));
    } else {
      visual.ring.scale.setScalar(1);
    }
    const chip = $('objective' + point.id);
    if (chip) {
      chip.classList.remove('blue-owner', 'red-owner', 'contested');
      if (point.contested) chip.classList.add('contested');
      else if (point.owner === 'BLUE') chip.classList.add('blue-owner');
      else if (point.owner === 'RED') chip.classList.add('red-owner');
      chip.querySelector('span').textContent = point.contested ? 'CONTESTED' : point.owner || 'NEUTRAL';
    }
  }
}

function createLabelTexture(text, color) {
  const canvasElement = document.createElement('canvas');
  canvasElement.width = 256;
  canvasElement.height = 96;
  const ctx = canvasElement.getContext('2d');
  ctx.fillStyle = 'rgba(5,10,14,.72)';
  ctx.beginPath();
  ctx.roundRect(10, 9, 236, 78, 16);
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.fillStyle = '#f1f7fa';
  ctx.font = 'bold 48px Arial';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 50);
  return new THREE.CanvasTexture(canvasElement);
}

function updateMatchUI(state) {
  if (!state) return;
  lastSnapshot = state;
  $('blueScore').textContent = String(Math.floor(state.scores?.BLUE || 0));
  $('redScore').textContent = String(Math.floor(state.scores?.RED || 0));
  $('matchClock').textContent = formatTime(state.timeRemaining);
  $('roundStatus').textContent = state.status === 'ended'
    ? (state.winner === 'DRAW' ? 'MATCH DRAW' : (state.winner || 'BLUE') + ' TEAM WINS')
    : state.status === 'waiting' ? 'WAITING FOR PLAYERS' : 'CAPTURE AND HOLD ZONES';
  updateObjectiveVisuals(state.points || []);
  renderRoster(state.players || []);
}

function renderRoster(players) {
  const blue = players.filter((p) => p.team === 'BLUE');
  const red = players.filter((p) => p.team === 'RED');
  $('blueRoster').innerHTML = blue.map((p) => '<div class="roster-player"><span>' + safeText(p.name) + '</span><b>' + (p.points || 0) + '</b></div>').join('') || '<small>Waiting for players</small>';
  $('redRoster').innerHTML = red.map((p) => '<div class="roster-player"><span>' + safeText(p.name) + '</span><b>' + (p.points || 0) + '</b></div>').join('') || '<small>Waiting for players</small>';
}

function safeText(value) {
  return String(value || 'RANGER').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);
}

function createRemotePlayer(entry) {
  const team = TEAM[entry.team] || TEAM.BLUE;
  const group = new THREE.Group();
  const bodyMaterial = new THREE.MeshStandardMaterial({ color: team.color, roughness: 0.58, metalness: 0.12 });
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.38, 0.85, 4, 8), bodyMaterial);
  body.position.y = 0.88;
  body.castShadow = true;
  group.add(body);

  const stripe = new THREE.Mesh(
    new THREE.TorusGeometry(0.42, 0.055, 8, 24),
    new THREE.MeshBasicMaterial({ color: team.color })
  );
  stripe.position.y = 1.55;
  stripe.rotation.x = Math.PI / 2;
  group.add(stripe);

  const marker = new THREE.Mesh(
    new THREE.SphereGeometry(0.12, 10, 8),
    new THREE.MeshBasicMaterial({ color: 0xf2ffd9 })
  );
  marker.position.y = 1.9;
  group.add(marker);

  const nameplate = makeLabel(String(entry.name || 'PLAYER').slice(0, 12), team.css);
  nameplate.position.y = 2.65;
  nameplate.scale.set(2.4, 0.9, 1);
  group.add(nameplate);

  scene.add(group);
  return { group, team: entry.team };
}

function updateRemotePlayers(entries) {
  const active = new Set();
  for (const entry of entries) {
    if (!entry || entry.id === localPlayerId) continue;
    active.add(entry.id);
    let remote = remotePlayers.get(entry.id);
    if (!remote || remote.team !== entry.team) {
      if (remote) scene.remove(remote.group);
      remote = createRemotePlayer(entry);
      remotePlayers.set(entry.id, remote);
    }
    remote.group.position.set(
      THREE.MathUtils.clamp(Number(entry.x) || 0, -23, 23),
      0,
      THREE.MathUtils.clamp(Number(entry.z) || 0, -23, 23)
    );
    remote.group.rotation.y = Number(entry.yaw) || 0;
  }
  for (const [id, remote] of remotePlayers.entries()) {
    if (!active.has(id)) {
      scene.remove(remote.group);
      remotePlayers.delete(id);
    }
  }
  $('playerCount').textContent = (remotePlayers.size + (socket ? 1 : 0)) + ' PLAYERS ONLINE';
}

function updateFps(dt) {
  fpsFrames++;
  fpsTimer += dt;
  if (fpsTimer >= 0.5) {
    $('fpsValue').textContent = String(Math.round(fpsFrames / fpsTimer));
    fpsFrames = 0;
    fpsTimer = 0;
  }
}

function animate() {
  const dt = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.elapsedTime;
  if (playing && document.pointerLockElement === canvas) updateMovement(dt);

  for (const objective of objectives.values()) {
    objective.group.rotation.y = Math.sin(elapsed * 0.25 + objective.x) * 0.025;
    objective.beam.material.opacity = effectsEnabled ? 0.14 + Math.sin(elapsed * 2 + objective.x) * 0.035 : 0;
  }

  if (socket && socket.readyState === WebSocket.OPEN && playing && elapsed - lastNetworkSend > 0.08) {
    socket.send(JSON.stringify({
      type: 'update',
      x: player.position.x,
      y: player.position.y,
      z: player.position.z,
      yaw,
      name: player.name
    }));
    lastNetworkSend = elapsed;
  }

  updateFps(dt);
  if (renderer) renderer.render(scene, camera);
}

function updateMovement(dt) {
  const forward = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw));
  const right = new THREE.Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
  const move = new THREE.Vector3();
  if (keys.KeyW) move.add(forward);
  if (keys.KeyS) move.sub(forward);
  if (keys.KeyD) move.add(right);
  if (keys.KeyA) move.sub(right);
  if (move.lengthSq() > 0) move.normalize();

  const sprint = keys.ShiftLeft || keys.ShiftRight;
  player.position.addScaledVector(move, (sprint ? 11 : player.speed) * dt);
  const limit = 21.8;
  player.position.x = THREE.MathUtils.clamp(player.position.x, -limit, limit);
  player.position.z = THREE.MathUtils.clamp(player.position.z, -limit, limit);

  if (keys.Space && grounded) {
    verticalVelocity = 6.2;
    grounded = false;
  }
  verticalVelocity -= 18 * dt;
  player.position.y += verticalVelocity * dt;
  if (player.position.y <= 1.65) {
    player.position.y = 1.65;
    verticalVelocity = 0;
    grounded = true;
  }
  camera.position.copy(player.position);
  camera.rotation.set(pitch, yaw, 0, 'YXZ');
}

function startGame() {
  if (selectedMode === 'control' && (!socket || socket.readyState !== WebSocket.OPEN)) {
    showToast('Connect to a game server to start a team match. Practice mode is available offline.');
    return;
  }
  player.name = $('nickname').value.trim().replace(/[^a-zA-Z0-9 _-]/g, '').slice(0, 16) || 'RANGER';
  $('nickname').value = player.name;
  updateTeamUI();

  playing = true;
  menu.classList.add('hidden');
  gameHud.classList.remove('hidden');
  matchHud.classList.toggle('hidden', selectedMode !== 'control');
  canvas.requestPointerLock?.();
}

function pauseGame() {
  if (!playing) return;
  playing = false;
  menu.classList.remove('hidden');
  gameHud.classList.add('hidden');
  matchHud.classList.add('hidden');
  scoreboard.classList.add('hidden');
  showToast('PAUSED — press PLAY NOW to resume');
}

function setMode(mode) {
  selectedMode = mode;
  $('controlModeButton').classList.toggle('selected', mode === 'control');
  $('practiceModeButton').classList.toggle('selected', mode === 'practice');
  $('modeCardTitle').textContent = mode === 'control' ? 'CONTROL POINTS' : 'FREE PRACTICE';
  $('modeCardMeta').innerHTML = mode === 'control' ? '3 ZONES <span>•</span> TEAM SCORE' : 'SOLO <span>•</span> EXPLORE';
  $('playButton').innerHTML = '<span class="play-triangle">▶</span> ' + (mode === 'control' ? 'PLAY CONTROL' : 'START PRACTICE') + ' <b>↗</b>';
}

function connectMultiplayer() {
  if (socket && socket.readyState <= WebSocket.OPEN) {
    socket.close();
    socket = null;
    $('connectButton').textContent = 'CONNECT';
    return;
  }

  player.name = $('nickname').value.trim().replace(/[^a-zA-Z0-9 _-]/g, '').slice(0, 16) || 'RANGER';
  let address = $('serverAddress').value.trim();
  if (!address) {
    address = (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host;
  }
  if (address.startsWith('http://')) address = 'ws://' + address.slice(7);
  else if (address.startsWith('https://')) address = 'wss://' + address.slice(8);
  else if (!address.startsWith('ws://') && !address.startsWith('wss://')) address = 'ws://' + address;
  if (!address.endsWith('/ws')) address = address.replace(/\/$/, '') + '/ws';

  try {
    socket = new WebSocket(address);
  } catch {
    showToast('Could not connect. Check the server address.');
    return;
  }

  networkStatus.textContent = 'CONNECTING';
  $('connectButton').textContent = 'CANCEL';
  socket.addEventListener('open', () => {
    networkStatus.textContent = 'CONNECTED';
    $('connectButton').textContent = 'DISCONNECT';
    socket.send(JSON.stringify({ type: 'hello', name: player.name }));
    showToast('Connected to VECTOR ARENA');
  });

  socket.addEventListener('message', (event) => {
    let packet;
    try { packet = JSON.parse(event.data); } catch { return; }
    if (packet.type === 'welcome') {
      localPlayerId = packet.id;
      localTeam = packet.team || 'BLUE';
      if (localTeam === 'BLUE') player.position.set(-18, 1.65, 16);
      else player.position.set(18, 1.65, 16);
      updateTeamUI();
      updateRemotePlayers(packet.players || []);
      updateMatchUI(packet.state);
    }
    if (packet.type === 'state') {
      updateRemotePlayers(packet.players || []);
      updateMatchUI(packet);
    }
  });

  socket.addEventListener('close', () => {
    networkStatus.textContent = desktopMode ? 'LOCAL SERVER READY' : 'OFFLINE TRAINING';
    $('connectButton').textContent = 'CONNECT';
    localPlayerId = null;
    clearRemotePlayers();
    $('playerCount').textContent = '0 PLAYERS ONLINE';
    showToast('Disconnected from server');
  });

  socket.addEventListener('error', () => {
    networkStatus.textContent = 'CONNECTION ERROR';
    $('connectButton').textContent = 'CONNECT';
    showToast('Server unavailable. Check the address and network.');
  });
}

function clearRemotePlayers() {
  for (const remote of remotePlayers.values()) scene.remove(remote.group);
  remotePlayers.clear();
}

function bindEvents() {
  $('playButton').addEventListener('click', startGame);
  $('controlModeButton').addEventListener('click', () => setMode('control'));
  $('practiceModeButton').addEventListener('click', () => setMode('practice'));
  $('settingsButton').addEventListener('click', () => settingsPanel.classList.remove('hidden'));
  $('closeSettings').addEventListener('click', () => settingsPanel.classList.add('hidden'));
  $('doneSettings').addEventListener('click', () => settingsPanel.classList.add('hidden'));
  $('connectButton').addEventListener('click', connectMultiplayer);
  $('qualityPreset').addEventListener('change', (event) => setPreset(event.target.value));

  $('renderScale').addEventListener('input', (event) => {
    renderScale = Number(event.target.value) / 100;
    $('renderScaleValue').value = event.target.value + '%';
    applyRenderScale();
  });
  $('fovRange').addEventListener('input', (event) => {
    fov = Number(event.target.value);
    $('fovValue').value = fov + '°';
    applySettings();
  });
  $('shadowsToggle').addEventListener('change', (event) => {
    shadowsEnabled = event.target.checked;
    applySettings();
  });
  $('effectsToggle').addEventListener('change', (event) => {
    effectsEnabled = event.target.checked;
    applySettings();
  });
  $('fpsToggle').addEventListener('change', (event) => {
    showFps = event.target.checked;
    document.querySelector('.hud-fps').style.visibility = showFps ? 'visible' : 'hidden';
  });

  window.addEventListener('keydown', (event) => {
    keys[event.code] = true;
    if (event.code === 'Space' && playing) event.preventDefault();
    if (event.code === 'Tab' && playing) {
      event.preventDefault();
      scoreboard.classList.remove('hidden');
    }
    if (event.code === 'Escape' && settingsPanel.classList.contains('hidden') && playing) {
      document.exitPointerLock?.();
    }
  });
  window.addEventListener('keyup', (event) => {
    keys[event.code] = false;
    if (event.code === 'Tab') scoreboard.classList.add('hidden');
  });
  window.addEventListener('blur', () => {
    Object.keys(keys).forEach((key) => { keys[key] = false; });
    scoreboard.classList.add('hidden');
  });

  document.addEventListener('mousemove', (event) => {
    if (!playing || document.pointerLockElement !== canvas) return;
    yaw -= event.movementX * 0.0022;
    pitch -= event.movementY * 0.0022;
    pitch = THREE.MathUtils.clamp(pitch, -1.48, 1.48);
  });

  document.addEventListener('pointerlockchange', () => {
    if (document.pointerLockElement !== canvas && playing) pauseGame();
  });
}

bindEvents();
init();
setMode('control');
updateTeamUI();

if (desktopMode) {
  const params = new URLSearchParams(location.search);
  const host = params.get('host') || '127.0.0.1';
  const port = params.get('port') || location.port;
  networkStatus.textContent = 'LOCAL SERVER READY';
  $('hostAddressInfo').textContent = 'HOST ADDRESS • ' + host + ':' + port;
  $('serverAddress').placeholder = 'Auto-connect to this PC';
  window.setTimeout(connectMultiplayer, 350);
}

showToast('Welcome to VECTOR ARENA');
