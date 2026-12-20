import * as THREE from '../vendor/three.module.js';
import { OrbitControls } from '../vendor/OrbitControls.js';
import * as R from './rules.js';
import { buildUnit, tree, ruin, sandbags, crate, hedgehog, TEAM_COLORS } from './models.js';
import { createLink, randomCode, normalizeCode } from './net.js';
import { sfx, unlockAudio, toggleMute, isMuted } from './sound.js';

const TEAM_NAME = { verde: 'Verde', arena: 'Arena' };
const $ = (id) => document.getElementById(id);

// ======================= Escena =======================
const canvas = $('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xa9c3cf);
scene.fog = new THREE.Fog(0xa9c3cf, 16, 34);

const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.minDistance = 5;
controls.maxDistance = 28;
controls.maxPolarAngle = Math.PI * 0.45;
controls.enablePan = false;
controls.target.set(0, 0, 0);

scene.add(new THREE.HemisphereLight(0xdfefff, 0x4a5a30, 0.9));
const sun = new THREE.DirectionalLight(0xfff1d6, 2.2);
sun.position.set(6, 12, 4);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 30 });
sun.shadow.bias = -0.0005;
scene.add(sun);

// Coordenadas: casilla (x, y) -> mundo. Verde (y=0) queda del lado +z.
const toWorld = (x, y) => new THREE.Vector3(x - 3.5, 0, 3.5 - y);
const TILE_TOP = 0.12;

// ---------- Tablero ----------
const tiles = [];
const boardGroup = new THREE.Group();
scene.add(boardGroup);
{
  const frame = new THREE.Mesh(new THREE.BoxGeometry(8.9, 0.3, 8.9), new THREE.MeshStandardMaterial({ color: 0x4b3a26, roughness: 0.9, flatShading: true }));
  frame.position.y = -0.06;
  frame.receiveShadow = true; frame.castShadow = true;
  boardGroup.add(frame);
  const light = new THREE.MeshStandardMaterial({ color: 0xc9b98a, roughness: 0.95, flatShading: true });
  const dark = new THREE.MeshStandardMaterial({ color: 0x6f8a45, roughness: 0.95, flatShading: true });
  const tileGeo = new THREE.BoxGeometry(0.98, 0.14, 0.98);
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
    const m = new THREE.Mesh(tileGeo, (x + y) % 2 === 0 ? dark : light);
    const p = toWorld(x, y);
    m.position.set(p.x, TILE_TOP - 0.07, p.z);
    m.receiveShadow = true;
    m.userData.square = [x, y];
    boardGroup.add(m);
    tiles.push(m);
  }
  // Letras y números en el borde
  const files = 'ABCDEFGH';
  for (let i = 0; i < 8; i++) {
    for (const [txt, x, z, rot] of [
      [files[i], i - 3.5, 4.22, 0], [files[i], i - 3.5, -4.22, Math.PI],
      [String(i + 1), -4.22, 3.5 - i, 0], [String(i + 1), 4.22, 3.5 - i, 0],
    ]) {
      const s = textSprite(txt);
      s.position.set(x, 0.1, z);
      s.rotation.set(-Math.PI / 2, 0, rot);
      boardGroup.add(s);
    }
  }
}

function textSprite(txt) {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#e8dcb5';
  g.font = 'bold 44px sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(txt, 32, 34);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.32), new THREE.MeshBasicMaterial({ map: tex, transparent: true }));
}

// ---------- Escenario alrededor (decorativo) ----------
{
  let seed = 7;
  const rng = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(40, 48), new THREE.MeshStandardMaterial({ color: 0x627a3c, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.2;
  ground.receiveShadow = true;
  scene.add(ground);

  // camino de tierra
  const road = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 60), new THREE.MeshStandardMaterial({ color: 0x8a7552, roughness: 1 }));
  road.rotation.x = -Math.PI / 2; road.rotation.z = 0.35;
  road.position.set(9, -0.19, 0);
  road.receiveShadow = true;
  scene.add(road);

  // trincheras detrás de cada ejército
  for (const z of [5.3, -5.3]) {
    const trench = new THREE.Mesh(new THREE.BoxGeometry(9, 0.05, 0.5), new THREE.MeshStandardMaterial({ color: 0x3d2f1f, roughness: 1 }));
    trench.position.set(0, -0.18, z);
    scene.add(trench);
    for (let i = -2; i <= 2; i++) {
      const sb = sandbags();
      sb.position.set(i * 1.8, -0.2, z + Math.sign(z) * 0.45);
      scene.add(sb);
    }
  }

  const place = (obj, minR, maxR) => {
    for (let tries = 0; tries < 20; tries++) {
      const a = rng() * Math.PI * 2, r = minR + rng() * (maxR - minR);
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (Math.abs(x) < 5.6 && Math.abs(z) < 6.2) continue;
      if (Math.abs(x - 9 - z * 0.36) < 1.2) continue; // no sobre el camino
      obj.position.set(x, -0.2, z);
      obj.rotation.y = rng() * Math.PI * 2;
      scene.add(obj);
      return;
    }
  };
  for (let i = 0; i < 70; i++) place(tree(rng), 7, 22);
  for (let i = 0; i < 5; i++) place(ruin(rng), 6.5, 11);
  for (let i = 0; i < 8; i++) place(crate(), 6, 9);
  for (let i = 0; i < 10; i++) place(hedgehog(), 6, 10);
  // colinas
  for (let i = 0; i < 9; i++) {
    const hill = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), new THREE.MeshStandardMaterial({ color: 0x5a7236, roughness: 1, flatShading: true }));
    hill.scale.set(2 + rng() * 3, 0.6 + rng() * 1.2, 2 + rng() * 3);
    place(hill, 13, 24);
    hill.position.y = -0.3;
  }
}

// ---------- Marcadores ----------
const markerGroup = new THREE.Group();
scene.add(markerGroup);
const MARK = {
  move: new THREE.MeshBasicMaterial({ color: 0x9dff6a, transparent: true, opacity: 0.55, depthWrite: false }),
  attack: new THREE.MeshBasicMaterial({ color: 0xff3b2f, transparent: true, opacity: 0.85, depthWrite: false }),
  fire: new THREE.MeshBasicMaterial({ color: 0xffa31a, transparent: true, opacity: 0.9, depthWrite: false }),
  select: new THREE.MeshBasicMaterial({ color: 0xffe14d, transparent: true, opacity: 0.9, depthWrite: false }),
  last: new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.16, depthWrite: false }),
};
function addMarker(kind, x, y) {
  const p = toWorld(x, y);
  let m;
  if (kind === 'move') m = new THREE.Mesh(new THREE.CircleGeometry(0.16, 20), MARK.move);
  else if (kind === 'last') m = new THREE.Mesh(new THREE.PlaneGeometry(0.98, 0.98), MARK.last);
  else if (kind === 'select') m = new THREE.Mesh(new THREE.RingGeometry(0.4, 0.47, 4, 1, Math.PI / 4), MARK.select);
  else if (kind === 'fire') {
    m = new THREE.Group();
    m.add(new THREE.Mesh(new THREE.RingGeometry(0.3, 0.36, 24), MARK.fire));
    for (let i = 0; i < 4; i++) {
      const bar = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 0.2), MARK.fire);
      bar.position.set(Math.cos(i * Math.PI / 2) * 0.38, Math.sin(i * Math.PI / 2) * 0.38, 0);
      bar.rotation.z = i * Math.PI / 2;
      m.add(bar);
    }
  } else m = new THREE.Mesh(new THREE.RingGeometry(0.36, 0.45, 24), MARK.attack);
  m.rotation.x = -Math.PI / 2;
  m.position.set(p.x, TILE_TOP + 0.005 + (kind === 'last' ? 0 : 0.01), p.z);
  m.userData.kind = kind;
  markerGroup.add(m);
}
function clearMarkers() {
  markerGroup.children.slice().forEach((m) => markerGroup.remove(m));
}

// ======================= Animación =======================
const tweens = [];
function tween(duration, fn) {
  return new Promise((resolve) => tweens.push({ t0: performance.now(), duration, fn, resolve }));
}
const wait = (ms) => tween(ms, () => {});
const ease = (t) => t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;

let shake = 0;
const particles = [];
const fxGroup = new THREE.Group();
scene.add(fxGroup);

function explosion(pos, big = false) {
  sfx(big ? 'bigboom' : 'boom');
  shake = Math.max(shake, big ? 0.22 : 0.12);
  const flash = new THREE.PointLight(0xffaa44, big ? 30 : 18, 4);
  flash.position.copy(pos).add(new THREE.Vector3(0, 0.4, 0));
  fxGroup.add(flash);
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffc04a, transparent: true }));
  ball.position.copy(pos).add(new THREE.Vector3(0, 0.25, 0));
  fxGroup.add(ball);
  tween(big ? 500 : 380, (t) => {
    ball.scale.setScalar(1 + t * (big ? 4 : 2.6));
    ball.material.opacity = 1 - t;
    ball.material.color.setHSL(0.1 - t * 0.08, 1, 0.6 - t * 0.3);
    flash.intensity = (big ? 30 : 18) * (1 - t);
  }).then(() => { fxGroup.remove(ball); fxGroup.remove(flash); });
  const n = big ? 26 : 16;
  for (let i = 0; i < n; i++) {
    const isSmoke = i % 3 === 0;
    const m = new THREE.Mesh(
      isSmoke ? new THREE.SphereGeometry(0.08, 6, 4) : new THREE.BoxGeometry(0.05, 0.05, 0.05),
      new THREE.MeshBasicMaterial({ color: isSmoke ? 0x555555 : (Math.random() < 0.5 ? 0xff8a1a : 0x3a2f22), transparent: true }),
    );
    m.position.copy(pos).add(new THREE.Vector3(0, 0.25, 0));
    const a = Math.random() * Math.PI * 2, s = 0.8 + Math.random() * 1.8;
    particles.push({
      m, life: 0, max: isSmoke ? 1.6 : 0.8, smoke: isSmoke,
      v: new THREE.Vector3(Math.cos(a) * s * (isSmoke ? 0.25 : 1), isSmoke ? 0.6 : 1.5 + Math.random() * 2, Math.sin(a) * s * (isSmoke ? 0.25 : 1)),
    });
    fxGroup.add(m);
  }
}

function muzzleFlash(pos) {
  const f = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), new THREE.MeshBasicMaterial({ color: 0xfff1a0, transparent: true }));
  f.position.copy(pos);
  fxGroup.add(f);
  tween(150, (t) => { f.scale.setScalar(1 + t * 2); f.material.opacity = 1 - t; }).then(() => fxGroup.remove(f));
}

async function projectile(from, to, { arc = 0, speed = 9, color = 0xffe08a } = {}) {
  const dist = from.distanceTo(to);
  const shell = new THREE.Mesh(new THREE.SphereGeometry(arc ? 0.06 : 0.035, 8, 6), new THREE.MeshBasicMaterial({ color }));
  fxGroup.add(shell);
  const dur = Math.max(120, (dist / speed) * 1000 * (arc ? 2.2 : 1));
  await tween(dur, (t) => {
    shell.position.lerpVectors(from, to, t);
    shell.position.y += Math.sin(Math.PI * t) * arc;
  });
  fxGroup.remove(shell);
}

// ======================= Unidades en el tablero =======================
const unitMeshes = new Map(); // id -> group
const facingFor = (team) => (team === 'verde' ? Math.PI : 0);

function hpBar(unit) {
  const max = R.UNIT_TYPES[unit.type].hp;
  const g = new THREE.Group();
  g.name = 'hp';
  if (max <= 1) return g;
  for (let i = 0; i < max; i++) {
    const pip = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, 0.02), new THREE.MeshBasicMaterial({ color: 0x55e05a }));
    pip.position.x = (i - (max - 1) / 2) * 0.19;
    g.add(pip);
  }
  g.position.y = 0.95;
  return g;
}
function updateHp(group, unit) {
  const hp = group.getObjectByName('hp');
  if (!hp) return;
  hp.children.forEach((pip, i) => pip.material.color.set(i < unit.hp ? 0x55e05a : 0x5a1d1d));
}

function spawnUnit(unit, x, y) {
  const g = new THREE.Group();
  const model = buildUnit(unit.type, unit.team);
  model.name = 'model';
  g.add(model);
  g.add(hpBar(unit));
  updateHp(g, unit);
  g.position.copy(toWorld(x, y)).setY(TILE_TOP);
  model.rotation.y = facingFor(unit.team);
  g.userData.unitId = unit.id;
  g.traverse((o) => { o.userData.unitId = unit.id; });
  scene.add(g);
  unitMeshes.set(unit.id, g);
  return g;
}

function syncAllMeshes() {
  const seen = new Set();
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
    const u = state.board[y][x];
    if (!u) continue;
    seen.add(u.id);
    let g = unitMeshes.get(u.id);
    if (g && g.userData.type !== u.type) { scene.remove(g); unitMeshes.delete(u.id); g = null; }
    if (!g) { g = spawnUnit(u, x, y); g.userData.type = u.type; }
    g.position.copy(toWorld(x, y)).setY(TILE_TOP);
    g.rotation.set(0, 0, 0);
    g.getObjectByName('model').rotation.set(0, facingFor(u.team), 0);
    g.visible = true;
    updateHp(g, u);
  }
  for (const [id, g] of unitMeshes) if (!seen.has(id)) { scene.remove(g); unitMeshes.delete(id); }
}

function findUnit(id) {
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
    const u = state.board[y][x];
    if (u && u.id === id) return { u, x, y };
  }
  return null;
}

async function turnModel(model, targetYaw, ms = 220) {
  const start = model.rotation.y;
  let d = targetYaw - start;
  d = Math.atan2(Math.sin(d), Math.cos(d));
  if (Math.abs(d) < 0.01) return;
  await tween(ms, (t) => { model.rotation.y = start + d * ease(t); });
}
const yawTo = (from, to) => Math.atan2(to.x - from.x, to.z - from.z);

async function moveMesh(g, type, toPos) {
  const from = g.position.clone();
  const jump = type === 'recon' ? 0.9 : (type === 'infantry' || type === 'commander') ? 0.12 : 0;
  const hops = (type === 'infantry' || type === 'commander') ? Math.max(1, Math.round(from.distanceTo(toPos))) * 2 : 1;
  const dur = 260 + from.distanceTo(toPos) * 170;
  sfx(type === 'tank' || type === 'elite' ? 'engine' : type === 'recon' ? 'whoosh' : 'step');
  await tween(dur, (t) => {
    const e = ease(t);
    g.position.lerpVectors(from, toPos, e);
    g.position.y = TILE_TOP + (type === 'recon' ? Math.sin(Math.PI * t) * jump : Math.abs(Math.sin(Math.PI * t * hops)) * jump);
  });
  g.position.copy(toPos).setY(TILE_TOP);
}

async function destroyMesh(g, big) {
  const model = g.getObjectByName('model');
  const hp = g.getObjectByName('hp');
  if (hp) hp.visible = false;
  const tilt = (Math.random() - 0.5) * 1.2;
  await tween(big ? 700 : 500, (t) => {
    model.rotation.z = tilt * t;
    g.position.y = TILE_TOP - t * 0.5;
    g.scale.setScalar(1 - t * 0.4);
  });
  scene.remove(g);
}

async function hitReact(g) {
  const model = g.getObjectByName('model');
  const base = model.position.clone();
  await tween(300, (t) => {
    model.position.x = base.x + Math.sin(t * 40) * 0.04 * (1 - t);
  });
  model.position.copy(base);
}

async function animateResult(result, nextState) {
  const g = unitMeshes.get(result.unitId);
  const model = g.getObjectByName('model');
  const fromPos = toWorld(...result.from).setY(TILE_TOP);
  const toPos = toWorld(...result.to).setY(TILE_TOP);
  await turnModel(model, yawTo(fromPos, toPos));

  if (result.kind === 'move') {
    await moveMesh(g, result.unitType, toPos);
  } else {
    const tg = unitMeshes.get(result.targetId);
    const muzzleLocal = model.userData.muzzle || new THREE.Vector3(0, 0.4, 0.3);
    const muzzle = model.localToWorld(muzzleLocal.clone());
    const hitPoint = toPos.clone().add(new THREE.Vector3(0, 0.3, 0));
    const turret = model.getObjectByName('turret');
    if (turret) { const z0 = turret.position.z; tween(160, (t) => { turret.position.z = z0 - Math.sin(Math.PI * t) * 0.06; }); }
    muzzleFlash(muzzle);
    sfx(result.kind === 'fire' ? 'cannon' : (result.unitType === 'infantry' || result.unitType === 'commander' || result.unitType === 'recon') ? 'shot' : 'cannon');
    if (result.kind === 'fire') await projectile(muzzle, hitPoint, { arc: 1.6, speed: 7, color: 0x333333 });
    else await projectile(muzzle, hitPoint, { speed: 14 });
    explosion(toPos, result.destroyed || result.kind === 'fire');
    if (result.destroyed) {
      await destroyMesh(tg, result.targetType === 'commander');
      unitMeshes.delete(result.targetId);
      if (result.moved) await moveMesh(g, result.unitType, toPos);
    } else {
      const t = nextState.board[result.to[1]][result.to[0]];
      if (t) updateHp(tg, t);
      await hitReact(tg);
    }
  }

  if (result.promoted) {
    sfx('promote');
    const pos = g.position.clone();
    await tween(250, (t) => g.scale.setScalar(1 - t * 0.9));
    scene.remove(g);
    unitMeshes.delete(result.unitId);
    const f = findUnitIn(nextState, result.unitId);
    const ng = spawnUnit(f.u, f.x, f.y);
    ng.userData.type = f.u.type;
    ng.position.copy(pos);
    ng.scale.setScalar(0.1);
    await tween(350, (t) => ng.scale.setScalar(0.1 + t * 0.9));
    toast('¡La Infantería ascendió a Tanque Élite!');
  } else {
    await turnModel(model, facingFor(result.team), 200);
  }
}

function findUnitIn(s, id) {
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
    const u = s.board[y][x];
    if (u && u.id === id) return { u, x, y };
  }
  return null;
}

// ======================= Partida =======================
let state = R.newGame();
let mode = null;        // 'local' | 'host' | 'guest'
let myTeam = 'verde';   // en línea, el equipo de este aparato
let link = null;
let roomCode = null;
let selected = null;    // [x, y]
let busy = false;
let autoRotate = true;
const remoteQueue = [];

const controllingTeam = () => (mode === 'local' ? state.turn : myTeam);
const canAct = () => !busy && !state.winner && mode && (mode === 'local' || (state.turn === myTeam && link && connected));
let connected = false;

function startGame(newMode, team = 'verde') {
  mode = newMode;
  myTeam = team;
  state = R.newGame();
  selected = null;
  syncAllMeshes();
  refreshMarkers();
  showScreen(null);
  $('hud').classList.remove('hidden');
  placeCamera(mode === 'local' ? 'verde' : myTeam, true);
  updateHud();
}

function placeCamera(team, instant = false) {
  const z = team === 'verde' ? 1 : -1;
  const aspect = window.innerWidth / window.innerHeight;
  // En pantallas angostas (celular vertical) la cámara se aleja y mira más desde arriba para que quepa el tablero.
  const narrow = aspect < 1;
  const dist = narrow ? Math.min(26, Math.max(10.5, 5.2 / (Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * aspect))) : 10.5;
  const target = narrow
    ? new THREE.Vector3(0, dist * 0.86, z * dist * 0.5)
    : new THREE.Vector3(0, dist * 0.72, z * dist * 0.72);
  if (instant) { camera.position.copy(target); controls.update(); return Promise.resolve(); }
  const start = camera.position.clone();
  // girar alrededor del tablero en lugar de cruzarlo por el centro
  const a0 = Math.atan2(start.x, start.z), a1 = Math.atan2(0, z);
  let da = a1 - a0; da = Math.atan2(Math.sin(da), Math.cos(da));
  const r0 = Math.hypot(start.x, start.z), r1 = Math.hypot(target.x, target.z);
  const y0 = start.y, y1 = target.y;
  return tween(900, (t) => {
    const e = ease(t);
    const a = a0 + da * e, r = r0 + (r1 - r0) * e;
    camera.position.set(Math.sin(a) * r, y0 + (y1 - y0) * e, Math.cos(a) * r);
  });
}

function refreshMarkers() {
  clearMarkers();
  if (state.lastAction) {
    addMarker('last', ...state.lastAction.from);
    addMarker('last', ...state.lastAction.to);
  }
  if (selected) {
    addMarker('select', ...selected);
    for (const a of R.actionsFor(state, ...selected)) addMarker(a.kind, ...a.to);
  }
}

async function doAction(action, { remote = false } = {}) {
  busy = true;
  selected = null;
  refreshMarkers();
  const prev = state;
  const { state: next, result } = R.apply(prev, action);
  if (!remote && link && connected) link.send({ t: 'action', from: action.from, to: action.to, n: prev.moveCount });
  try { await animateResult(result, next); } catch (e) { console.error(e); }
  state = next;
  syncAllMeshes();
  refreshMarkers();
  updateHud();
  if (state.winner) {
    showEnd();
  } else {
    const dangerTeam = state.turn;
    if (R.commanderInDanger(state, dangerTeam) && (mode === 'local' || dangerTeam === myTeam)) {
      toast(mode === 'local' ? `¡Comandante ${TEAM_NAME[dangerTeam]} en peligro!` : '¡Tu Comandante está en peligro!', 'warn');
      sfx('alarm');
    }
    if (mode === 'local' && autoRotate) await placeCamera(state.turn);
  }
  busy = false;
  if (remoteQueue.length) handleRemote(remoteQueue.shift());
}

// ---------- Clic / toque ----------
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let downAt = null;
canvas.addEventListener('pointerdown', (e) => { downAt = [e.clientX, e.clientY]; unlockAudio(); });
canvas.addEventListener('pointerup', (e) => {
  if (!downAt) return;
  const moved = Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]);
  downAt = null;
  if (moved > 8) return;
  const rect = canvas.getBoundingClientRect();
  pointer.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects([...tiles, ...unitMeshes.values()], true);
  for (const h of hits) {
    if (h.object.userData.square) return onSquare(h.object.userData.square);
    if (h.object.userData.unitId) {
      const f = findUnit(h.object.userData.unitId);
      if (f) return onSquare([f.x, f.y]);
    }
  }
});

function onSquare([x, y]) {
  if (!mode || state.winner) return;
  const u = R.at(state, x, y);
  if (u) showInfo(u); else hideInfo();
  if (busy) return;
  const team = controllingTeam();

  if (selected) {
    const action = R.actionsFor(state, ...selected).find((a) => a.to[0] === x && a.to[1] === y);
    if (action) {
      if (!canAct()) return;
      return doAction(action);
    }
  }
  if (u && u.team === team) {
    if (mode !== 'local' && state.turn !== myTeam) { toast('Espera: es el turno del rival.'); return; }
    if (mode !== 'local' && !connected) { toast('Esperando la conexión con el otro jugador…'); return; }
    selected = [x, y];
    sfx('click');
    const acts = R.actionsFor(state, x, y);
    if (!acts.length) toast('Esta unidad no tiene movimientos ahora.');
  } else {
    selected = null;
  }
  refreshMarkers();
}

// ======================= En línea =======================
function startOnline(role, code) {
  if (link) link.close();
  connected = false;
  roomCode = code;
  mode = role;
  myTeam = role === 'host' ? 'verde' : 'arena';
  state = R.newGame();
  syncAllMeshes();
  refreshMarkers();
  placeCamera(myTeam, true);
  showScreen('lobby');
  $('lobby-code').textContent = code;
  const url = shareUrl(code);
  $('lobby-link').textContent = url;
  $('lobby-title').textContent = role === 'host' ? 'Sala creada' : 'Entrando a la sala';
  $('lobby-status').textContent = role === 'host' ? 'Pásale este código al otro jugador. Esperando que entre…' : 'Conectando…';
  $('lobby-share').classList.toggle('hidden', role !== 'host');
  $('lobby-retry').classList.add('hidden');

  link = createLink(role, code);
  link.onStatus((s, info) => {
    if (s === 'waiting') $('lobby-status').textContent = 'Pásale este código al otro jugador. Esperando que entre…';
    if (s === 'connected') {
      connected = true;
      sfx('promote');
      if (role === 'host') link.send({ t: 'state', state });
      else link.send({ t: 'sync-request' });
      showScreen(null);
      $('hud').classList.remove('hidden');
      toast(role === 'host' ? '¡El otro jugador entró! Tú eres Verde y empiezas.' : '¡Conectado! Tú eres Arena. Empieza Verde.');
      updateHud();
    }
    if (s === 'lost') {
      connected = false;
      updateHud();
      toast('Se perdió la conexión con el otro jugador.', 'warn');
      if (role === 'guest') setTimeout(() => link && link.retry && link.retry(), 1500);
    }
    if (s === 'error') {
      $('lobby-status').textContent = info;
      $('lobby-retry').classList.remove('hidden');
      if (!$('lobby').classList.contains('hidden')) return;
      toast(info, 'warn');
    }
  });
  link.onMessage((m) => {
    if (busy && m.t === 'action') remoteQueue.push(m);
    else handleRemote(m);
  });
}

function handleRemote(m) {
  if (!m || !m.t) return;
  if (m.t === 'state' && mode === 'guest') {
    state = m.state;
    selected = null;
    remoteQueue.length = 0;
    syncAllMeshes();
    refreshMarkers();
    hideEnd();
    updateHud();
    if (state.winner) showEnd();
  } else if (m.t === 'sync-request' && mode === 'host') {
    link.send({ t: 'state', state });
  } else if (m.t === 'action') {
    if (m.n !== state.moveCount) { if (mode === 'guest') link.send({ t: 'sync-request' }); else link.send({ t: 'state', state }); return; }
    const action = R.isLegal(state, state.turn, m.from, m.to);
    if (!action) { if (mode === 'guest') link.send({ t: 'sync-request' }); else link.send({ t: 'state', state }); return; }
    doAction(action, { remote: true });
  } else if (m.t === 'restart') {
    if (mode === 'host') restartOnline();
  }
}

function restartOnline() {
  state = R.newGame();
  selected = null;
  syncAllMeshes();
  refreshMarkers();
  hideEnd();
  updateHud();
  link.send({ t: 'state', state });
  toast('¡Nueva partida!');
}

function shareUrl(code) {
  const u = new URL(location.href);
  u.search = '';
  u.searchParams.set('sala', code);
  const red = new URLSearchParams(location.search).get('red');
  if (red) u.searchParams.set('red', red);
  return u.toString();
}

// ======================= Interfaz =======================
function showScreen(id) {
  for (const s of ['menu', 'lobby', 'join']) $(s).classList.toggle('hidden', s !== id);
}

function updateHud() {
  const turnTeam = state.turn;
  const chip = $('turn-chip');
  chip.style.background = '#' + TEAM_COLORS[turnTeam].main.toString(16).padStart(6, '0');
  let label;
  if (mode === 'local') label = `Turno: ${TEAM_NAME[turnTeam]}`;
  else if (!connected) label = 'Sin conexión';
  else label = turnTeam === myTeam ? `Tu turno (${TEAM_NAME[myTeam]})` : `Turno del rival (${TEAM_NAME[turnTeam]})`;
  $('turn-label').textContent = label;
  $('room-badge').classList.toggle('hidden', mode === 'local' || !roomCode);
  $('room-badge').textContent = roomCode ? `Sala ${roomCode}` : '';
  $('btn-rotate').classList.toggle('hidden', mode !== 'local');
  $('btn-rotate').classList.toggle('off', !autoRotate);
  $('btn-sound').textContent = isMuted() ? '🔇' : '🔊';
  const counts = { verde: 0, arena: 0 };
  for (const row of state.board) for (const u of row) if (u) counts[u.team]++;
  $('count-verde').textContent = counts.verde;
  $('count-arena').textContent = counts.arena;
}

function showInfo(u) {
  const t = R.UNIT_TYPES[u.type];
  $('info-name').textContent = t.name;
  $('info-team').textContent = TEAM_NAME[u.team];
  $('info-team').className = 'team-tag ' + u.team;
  $('info-chess').textContent = `En ajedrez: ${t.chess}`;
  $('info-hp').textContent = t.hp > 1 ? `Vida: ${u.hp} de ${t.hp}` : 'Vida: 1 golpe';
  $('info-desc').textContent = t.desc;
  $('info').classList.remove('hidden');
}
function hideInfo() { $('info').classList.add('hidden'); }

let toastTimer;
function toast(msg, kind = '') {
  const el = $('toast');
  el.textContent = msg;
  el.className = 'show ' + kind;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.className = ''; }, 2600);
}

function showEnd() {
  const w = state.winner;
  let title, sub;
  if (w === 'empate') { title = '¡Empate!'; sub = 'Nadie puede moverse.'; }
  else if (mode === 'local') { title = `¡Gana ${TEAM_NAME[w]}!`; sub = `El Comandante ${TEAM_NAME[R.enemyOf(w)]} fue destruido.`; }
  else if (w === myTeam) { title = '¡Victoria!'; sub = 'Destruiste al Comandante enemigo.'; }
  else { title = 'Derrota'; sub = 'Tu Comandante fue destruido.'; }
  $('end-title').textContent = title;
  $('end-sub').textContent = sub;
  setTimeout(() => $('end').classList.remove('hidden'), 400);
  sfx(w === myTeam || mode === 'local' ? 'win' : 'lose');
}
function hideEnd() { $('end').classList.add('hidden'); }

function buildHelp() {
  const list = $('help-units');
  list.innerHTML = '';
  for (const [k, t] of Object.entries(R.UNIT_TYPES)) {
    const li = document.createElement('li');
    li.innerHTML = `<b>${t.name}</b> <span class="muted">(${t.chess}${t.hp > 1 ? ` · ${t.hp} golpes` : ''})</span><br>${t.desc}`;
    list.appendChild(li);
  }
}
buildHelp();

// Botones
$('btn-local').onclick = () => { unlockAudio(); startGame('local'); toast('Empieza Verde. Toca una de tus unidades.'); };
$('btn-host').onclick = () => { unlockAudio(); startOnline('host', randomCode()); };
$('btn-join').onclick = () => { unlockAudio(); showScreen('join'); $('join-code').focus(); };
$('join-go').onclick = () => {
  const code = normalizeCode($('join-code').value);
  if (code.length < 4) { $('join-error').textContent = 'Escribe el código que te dieron.'; return; }
  startOnline('guest', code);
};
$('join-code').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('join-go').click(); });
$('join-back').onclick = () => showScreen('menu');
$('lobby-back').onclick = () => { if (link) link.close(); link = null; mode = null; roomCode = null; showScreen('menu'); };
$('lobby-retry').onclick = () => startOnline(mode, roomCode);
$('lobby-copy').onclick = async () => {
  try { await navigator.clipboard.writeText(shareUrl(roomCode)); toast('Link copiado'); } catch (e) { toast('No se pudo copiar; usa el código.'); }
};
$('lobby-share').onclick = async () => {
  const url = shareUrl(roomCode);
  if (navigator.share) { try { await navigator.share({ title: 'World War Chess 3D', text: `¡Juguemos! Código de sala: ${roomCode}`, url }); } catch (e) {} }
  else $('lobby-copy').click();
};
$('btn-menu').onclick = () => {
  if (mode !== 'local' && connected && !confirmLeave()) return;
  if (link) link.close();
  link = null; mode = null; connected = false; roomCode = null;
  hideEnd(); hideInfo();
  $('hud').classList.add('hidden');
  showScreen('menu');
};
function confirmLeave() {
  // sin cuadros de diálogo del navegador: se pide tocar dos veces
  if (confirmLeave.armed) { confirmLeave.armed = false; return true; }
  confirmLeave.armed = true;
  toast('Toca otra vez "Menú" para salir de la partida en línea.', 'warn');
  setTimeout(() => { confirmLeave.armed = false; }, 3000);
  return false;
}
$('btn-rotate').onclick = () => { autoRotate = !autoRotate; updateHud(); toast(autoRotate ? 'La cámara gira hacia quien tiene el turno.' : 'La cámara se queda quieta.'); };
$('btn-sound').onclick = () => { toggleMute(); updateHud(); };
$('btn-help').onclick = () => $('help').classList.remove('hidden');
$('menu-help').onclick = () => $('help').classList.remove('hidden');
$('help-close').onclick = () => $('help').classList.add('hidden');
$('info-close').onclick = hideInfo;
$('end-again').onclick = () => {
  if (mode === 'local') { hideEnd(); startGame('local'); }
  else if (mode === 'host') restartOnline();
  else { link.send({ t: 'restart' }); toast('Pidiendo revancha…'); }
};
$('end-menu').onclick = () => { hideEnd(); $('btn-menu').click(); if (mode) $('btn-menu').click(); };

// Entrar directo con ?sala=CODIGO
{
  const code = normalizeCode(new URLSearchParams(location.search).get('sala'));
  if (code) startOnline('guest', code);
}

// ======================= Bucle =======================
function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
let wasNarrow = window.innerWidth < window.innerHeight;
window.addEventListener('resize', () => {
  resize();
  const narrow = window.innerWidth < window.innerHeight;
  if (narrow !== wasNarrow && !busy) placeCamera(mode === 'local' || !mode ? state.turn : myTeam, true);
  wasNarrow = narrow;
});
resize();
placeCamera('verde', true);
syncAllMeshes();

let last = performance.now();
const camOffset = new THREE.Vector3();
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  for (let i = tweens.length - 1; i >= 0; i--) {
    const tw = tweens[i];
    const t = Math.min(1, (now - tw.t0) / tw.duration);
    tw.fn(t);
    if (t >= 1) { tweens.splice(i, 1); tw.resolve(); }
  }
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life += dt;
    p.v.y -= (p.smoke ? -0.3 : 6) * dt;
    p.m.position.addScaledVector(p.v, dt);
    if (p.smoke) p.m.scale.setScalar(1 + p.life * 1.8);
    if (p.m.position.y < TILE_TOP) { p.m.position.y = TILE_TOP; p.v.multiplyScalar(0.3); }
    p.m.material.opacity = (p.smoke ? 0.55 : 1) * (1 - p.life / p.max);
    if (p.life >= p.max) { fxGroup.remove(p.m); particles.splice(i, 1); }
  }
  // banderas y barras de vida miran a la cámara
  const t = now / 1000;
  for (const g of unitMeshes.values()) {
    const hp = g.getObjectByName('hp');
    if (hp && hp.children.length) hp.quaternion.copy(camera.quaternion);
    const flag = g.getObjectByName('flag');
    if (flag) flag.rotation.y = Math.sin(t * 3 + g.userData.unitId) * 0.25;
  }
  // marcadores laten
  const pulse = 0.85 + Math.sin(t * 5) * 0.15;
  markerGroup.children.forEach((m) => { if (m.userData.kind === 'attack' || m.userData.kind === 'fire') m.scale.setScalar(pulse); });

  controls.update();
  const camDist = camera.position.length();
  scene.fog.near = camDist + 4;
  scene.fog.far = camDist + 22;
  if (shake > 0) {
    camOffset.set((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    camera.position.add(camOffset);
    renderer.render(scene, camera);
    camera.position.sub(camOffset);
    shake = Math.max(0, shake - dt * 0.8);
  } else renderer.render(scene, camera);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

// para pruebas automáticas
window.__game = { get state() { return state; }, get busy() { return busy; }, get connected() { return connected; }, onSquare, doAction, R };
