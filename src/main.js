import * as THREE from 'three';

const $ = (id) => document.getElementById(id);
const canvas = $('gameCanvas');
const menu = $('menu');
const gameHud = $('gameHud');
const settingsPanel = $('settingsPanel');
const toast = $('toast');
const fpsValue = $('fpsValue');
const networkStatus = $('networkStatus');
const playerCount = $('playerCount');
const scoreValue = $('scoreValue');

let scene, camera, renderer, clock;
let playing = false;
let score = 0;
let fpsFrames = 0;
let fpsTimer = 0;
let lastNetworkSend = 0;
let socket = null;
let localPlayerId = null;
let remotePlayers = new Map();
let toastTimer = 0;
let effectsEnabled = true;
let shadowsEnabled = true;
let renderScale = 0.85;
let fov = 90;
let showFps = true;
let yaw = 0;
let pitch = 0;
let verticalVelocity = 0;
let grounded = true;
let shotCooldown = 0;
const keys = Object.create(null);
const drones = [];
const pulses = [];
const raycaster = new THREE.Raycaster();
const direction = new THREE.Vector3();
const player = { position: new THREE.Vector3(0, 1.65, 12), speed: 7.5, name: 'Ranger' };

const materials = {
  floor: new THREE.MeshStandardMaterial({ color: 0x18232a, roughness: 0.94 }),
  wall: new THREE.MeshStandardMaterial({ color: 0x29363a, roughness: 0.82 }),
  dark: new THREE.MeshStandardMaterial({ color: 0x10191d, roughness: 0.8 }),
  accent: new THREE.MeshStandardMaterial({ color: 0xb7f35c, emissive: 0x355d16, emissiveIntensity: 0.7 }),
  drone: new THREE.MeshStandardMaterial({ color: 0x9fe5df, emissive: 0x1c7978, emissiveIntensity: 1.2, metalness: 0.45, roughness: 0.28 })
};

function showToast(message) {
  toast.textContent = message;
  toast.classList.remove('hidden');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.add('hidden'), 2600);
}

function makeBox(x, y, z, sx, sy, sz, material, cast = true) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), material);
  mesh.position.set(x, y, z);
  mesh.castShadow = cast;
  mesh.receiveShadow = true;
  scene.add(mesh);
  return mesh;
}

function createDrone(index) {
  const group = new THREE.Group();
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.48, 1), materials.drone);
  core.castShadow = true;
  group.add(core);
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.68, 0.045, 8, 24),
    new THREE.MeshBasicMaterial({ color: 0xb7f35c })
  );
  ring.rotation.x = Math.PI / 2;
  group.add(ring);
  const eye = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), new THREE.MeshBasicMaterial({ color: 0xf2ffe0 }));
  eye.position.set(0, 0, 0.45);
  group.add(eye);
  group.position.set(Math.cos(index * 1.25) * 9, 2.2 + (index % 2), Math.sin(index * 1.25) * 8);
  scene.add(group);
  drones.push({ group, baseX: group.position.x, baseZ: group.position.z, phase: index * 1.4, hitAt: 0 });
}

function buildArena() {
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), materials.floor);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  const grid = new THREE.GridHelper(90, 45, 0x607a66, 0x2d4140);
  grid.position.y = 0.015;
  if (Array.isArray(grid.material)) grid.material.forEach((m) => { m.transparent = true; m.opacity = 0.24; });
  else { grid.material.transparent = true; grid.material.opacity = 0.24; }
  scene.add(grid);

  makeBox(0, 2, -24, 50, 4, 1, materials.wall);
  makeBox(0, 2, 24, 50, 4, 1, materials.wall);
  makeBox(-24, 2, 0, 1, 4, 48, materials.wall);
  makeBox(24, 2, 0, 1, 4, 48, materials.wall);

  const cover = [
    [-9, 1, -8, 5, 2, 2], [8, 1.2, -9, 3, 2.4, 5],
    [-13, 1.4, 7, 3, 2.8, 4], [12, 1, 8, 5, 2, 2],
    [0, 1.1, -15, 6, 2.2, 2], [0, 1, 5, 3, 2, 3],
    [-17, 1, -14, 3, 2, 3], [17, 1, -14, 3, 2, 3]
  ];
  cover.forEach((c, i) => makeBox(c[0], c[1], c[2], c[3], c[4], c[5], i % 2 ? materials.dark : materials.wall));

  for (let i = 0; i < 8; i++) {
    const pillar = makeBox(-19 + i * 5.4, 2.2, -22, 0.45, 4.4, 0.45, materials.accent, false);
    pillar.material = materials.accent;
  }
  for (let i = 0; i < 6; i++) createDrone(i);
}

function init() {
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b1217);
  scene.fog = new THREE.Fog(0x0b1217, 26, 72);
  camera = new THREE.PerspectiveCamera(fov, window.innerWidth / window.innerHeight, 0.1, 150);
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
  const sun = new THREE.DirectionalLight(0xd8f3c4, 2.3);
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
  if (!renderer) return;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5) * renderScale);
}

function applySettings() {
  camera.fov = fov;
  camera.updateProjectionMatrix();
  renderer.shadowMap.enabled = shadowsEnabled;
  renderer.shadowMap.needsUpdate = true;
  materials.accent.emissiveIntensity = effectsEnabled ? 0.7 : 0;
  materials.drone.emissiveIntensity = effectsEnabled ? 1.2 : 0.25;
  applyRenderScale();
}

function setPreset(preset) {
  const values = {
    low: { scale: 0.6, shadows: false, effects: false },
    balanced: { scale: 0.85, shadows: true, effects: true },
    high: { scale: 1, shadows: true, effects: true },
    ultra: { scale: 1, shadows: true, effects: true }
  };
  const config = values[preset] || values.balanced;
  renderScale = config.scale;
  shadowsEnabled = config.shadows;
  effectsEnabled = config.effects;
  $('renderScale').value = String(Math.round(renderScale * 100));
  $('renderScaleValue').value = Math.round(renderScale * 100) + '%';
  $('shadowsToggle').checked = shadowsEnabled;
  $('effectsToggle').checked = effectsEnabled;
  applySettings();
}

function updateScore() {
  scoreValue.textContent = String(score).padStart(3, '0');
}

function pulseAt(position) {
  if (!effectsEnabled) return;
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 10, 8),
    new THREE.MeshBasicMaterial({ color: 0xcaff82, transparent: true, opacity: 0.9 })
  );
  mesh.position.copy(position);
  scene.add(mesh);
  pulses.push({ mesh, life: 0.28, maxLife: 0.28 });
}

function firePulse() {
  if (!playing || document.pointerLockElement !== canvas || shotCooldown > 0) return;
  shotCooldown = 0.22;
  raycaster.setFromCamera(new THREE.Vector2(0, 0), camera);
  const targets = drones.filter((d) => d.hitAt <= 0).map((d) => d.group.children[0]);
  const hits = raycaster.intersectObjects(targets, false);
  if (hits.length && hits[0].distance < 45) {
    const drone = drones.find((d) => d.group.children[0] === hits[0].object);
    if (drone) {
      drone.hitAt = 1.1;
      drone.group.visible = false;
      score += 1;
      updateScore();
      pulseAt(hits[0].point);
      const message = $('hitMessage');
      message.textContent = 'DRONE TAGGED +1';
      message.style.opacity = '1';
      window.setTimeout(() => { message.style.opacity = '0'; }, 520);
    }
  }
}

function respawnDrone(drone) {
  drone.group.position.set(drone.baseX, 2.2 + (Math.random() * 1.8), drone.baseZ);
  drone.group.visible = true;
  drone.hitAt = 0;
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
  const speed = keys.ShiftLeft || keys.ShiftRight ? 11 : player.speed;
  player.position.addScaledVector(move, speed * dt);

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

function updateDrones(dt, elapsed) {
  drones.forEach((drone, index) => {
    if (drone.hitAt > 0) {
      drone.hitAt -= dt;
      if (drone.hitAt <= 0) respawnDrone(drone);
      return;
    }
    const phase = elapsed * 0.75 + drone.phase;
    drone.group.position.x = drone.baseX + Math.sin(phase) * 1.5;
    drone.group.position.z = drone.baseZ + Math.cos(phase * 0.8) * 1.2;
    drone.group.position.y = 2.5 + Math.sin(phase * 1.7) * 0.55 + (index % 2) * 0.4;
    drone.group.rotation.y += dt * 0.65;
    drone.group.rotation.z = Math.sin(phase) * 0.12;
  });
}

function updatePulses(dt) {
  for (let i = pulses.length - 1; i >= 0; i--) {
    const pulse = pulses[i];
    pulse.life -= dt;
    const t = Math.max(0, pulse.life / pulse.maxLife);
    pulse.mesh.scale.setScalar(1 + (1 - t) * 2.8);
    pulse.mesh.material.opacity = t;
    if (pulse.life <= 0) {
      scene.remove(pulse.mesh);
      pulse.mesh.geometry.dispose();
      pulse.mesh.material.dispose();
      pulses.splice(i, 1);
    }
  }
}

function updateFps(dt) {
  fpsFrames++;
  fpsTimer += dt;
  if (fpsTimer >= 0.5) {
    const fps = Math.round(fpsFrames / fpsTimer);
    fpsValue.textContent = String(fps);
    fpsFrames = 0;
    fpsTimer = 0;
  }
}

function animate() {
  const dt = Math.min(clock.getDelta(), 0.05);
  shotCooldown = Math.max(0, shotCooldown - dt);
  if (playing && document.pointerLockElement === canvas) updateMovement(dt);
  updateDrones(dt, clock.elapsedTime);
  updatePulses(dt);
  updateFps(dt);
  if (socket && socket.readyState === WebSocket.OPEN && playing && clock.elapsedTime - lastNetworkSend > 0.08) {
    socket.send(JSON.stringify({
      type: 'update',
      x: player.position.x,
      y: player.position.y,
      z: player.position.z,
      yaw: yaw,
      name: player.name
    }));
    lastNetworkSend = clock.elapsedTime;
  }
  if (renderer) renderer.render(scene, camera);
}

function startTraining() {
  playing = true;
  menu.classList.add('hidden');
  gameHud.classList.remove('hidden');
  canvas.requestPointerLock?.();
}

function pauseGame() {
  playing = false;
  menu.classList.remove('hidden');
  gameHud.classList.add('hidden');
  showToast('PAUSED — press START TRAINING to resume');
}

function connectMultiplayer() {
  if (socket && socket.readyState <= WebSocket.OPEN) {
    socket.close();
    socket = null;
    return;
  }
  const supplied = $('serverAddress').value.trim();
  let address = supplied;
  if (!address) {
    const scheme = location.protocol === 'https:' ? 'wss:' : 'ws:';
    address = scheme + '//' + location.host;
  }
  if (!address.startsWith('ws://') && !address.startsWith('wss://')) {
    address = (location.protocol === 'https:' ? 'wss://' : 'ws://') + address;
  }
  if (address.startsWith('http://')) address = 'ws://' + address.slice(7);
  if (address.startsWith('https://')) address = 'wss://' + address.slice(8);
  if (address.startsWith('https://')) address = 'wss://' + address.slice(8);
  if (!address.endsWith('/ws')) address = address.replace(/\/$/, '') + '/ws';

  try {
    socket = new WebSocket(address);
  } catch (error) {
    showToast('Could not create connection. Check the server address.');
    return;
  }

  networkStatus.textContent = 'CONNECTING';
  $('connectButton').textContent = 'CANCEL';
  socket.addEventListener('open', () => {
    networkStatus.textContent = 'CONNECTED';
    $('connectButton').textContent = 'DISCONNECT';
    socket.send(JSON.stringify({ type: 'hello', name: player.name }));
    showToast('Connected to multiplayer server');
  });
  socket.addEventListener('message', (event) => {
    let packet;
    try { packet = JSON.parse(event.data); } catch { return; }
    if (packet.type === 'welcome') {
      localPlayerId = packet.id;
      updateRemotePlayers(packet.players || []);
    }
    if (packet.type === 'snapshot') updateRemotePlayers(packet.players || []);
  });
  socket.addEventListener('close', () => {
    networkStatus.textContent = 'OFFLINE TRAINING';
    $('connectButton').textContent = 'CONNECT';
    localPlayerId = null;
    clearRemotePlayers();
    playerCount.textContent = '0 PLAYERS ONLINE';
    showToast('Disconnected from server');
  });
  socket.addEventListener('error', () => {
    networkStatus.textContent = 'CONNECTION ERROR';
    showToast('Server unavailable. Start the Node server first.');
  });
}

function clearRemotePlayers() {
  for (const remote of remotePlayers.values()) scene.remove(remote.group);
  remotePlayers.clear();
}

function makeRemotePlayer(entry) {
  const group = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.38, 0.8, 4, 8),
    new THREE.MeshStandardMaterial({ color: 0xb7f35c, roughness: 0.65 })
  );
  body.position.y = 0.85;
  group.add(body);
  const marker = new THREE.Mesh(
    new THREE.SphereGeometry(0.12, 10, 8),
    new THREE.MeshBasicMaterial({ color: 0xf2ffd9 })
  );
  marker.position.y = 1.85;
  group.add(marker);
  scene.add(group);
  return { group, name: entry.name || 'Ranger' };
}

function updateRemotePlayers(entries) {
  const active = new Set();
  for (const entry of entries) {
    if (!entry || entry.id === localPlayerId) continue;
    active.add(entry.id);
    let remote = remotePlayers.get(entry.id);
    if (!remote) {
      remote = makeRemotePlayer(entry);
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
  playerCount.textContent = remotePlayers.size + ' OTHER PLAYERS';
}

function bindSettings() {
  $('playButton').addEventListener('click', startTraining);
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
  });
  window.addEventListener('keyup', (event) => { keys[event.code] = false; });
  window.addEventListener('blur', () => { Object.keys(keys).forEach((key) => { keys[key] = false; }); });
  document.addEventListener('mousemove', (event) => {
    if (!playing || document.pointerLockElement !== canvas) return;
    yaw -= event.movementX * 0.0022;
    pitch -= event.movementY * 0.0022;
    pitch = THREE.MathUtils.clamp(pitch, -1.48, 1.48);
  });
  document.addEventListener('mousedown', (event) => {
    if (event.button === 0) firePulse();
  });
  document.addEventListener('pointerlockchange', () => {
    if (document.pointerLockElement !== canvas && playing) pauseGame();
  });
}

bindSettings();
init();
if (new URLSearchParams(location.search).has('desktop')) {
  networkStatus.textContent = 'LOCAL SERVER READY';
  $('hostAddressInfo').textContent = 'LOCAL SERVER READY • PORT ' + location.port;
  $('serverAddress').placeholder = 'Auto-connect to this PC';
}
showToast('Arena ready — press START TRAINING');
