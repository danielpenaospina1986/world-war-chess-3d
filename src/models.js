// Modelos 3D de las unidades, hechos con figuras simples (low-poly).
import * as THREE from '../vendor/three.module.js';

export const TEAM_COLORS = {
  verde: { main: 0x5b6e34, dark: 0x3c4a22, accent: 0xd9c25a, flag: 0x7fa83a },
  arena: { main: 0xc4a46a, dark: 0x8a7046, accent: 0x8b2e2e, flag: 0xb8452e },
};

const matCache = new Map();
function mat(color, opts = {}) {
  const key = color + JSON.stringify(opts);
  if (!matCache.has(key)) {
    matCache.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.8, metalness: 0.1, flatShading: true, ...opts }));
  }
  return matCache.get(key);
}
const METAL = () => mat(0x2c2c2c, { metalness: 0.5, roughness: 0.5 });
const SKIN = () => mat(0xd8a47f);

function mesh(geo, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}
const box = (w, h, d, m, x, y, z) => mesh(new THREE.BoxGeometry(w, h, d), m, x, y, z);
const cyl = (rt, rb, h, m, x, y, z, seg = 10) => mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m, x, y, z);

function tracks(g, c, width, length, y = 0.09) {
  for (const side of [-1, 1]) {
    g.add(box(0.12, 0.16, length, mat(0x262626), side * width / 2, y, 0));
    for (let i = 0; i < 4; i++) {
      const w = cyl(0.07, 0.07, 0.13, METAL(), side * width / 2, y, -length / 2 + 0.08 + i * (length - 0.16) / 3);
      w.rotation.z = Math.PI / 2;
      g.add(w);
    }
  }
}

function heavyTank(c) {
  const g = new THREE.Group();
  tracks(g, c, 0.5, 0.72);
  g.add(box(0.44, 0.16, 0.68, mat(c.main), 0, 0.22, 0));
  g.add(box(0.36, 0.06, 0.2, mat(c.dark), 0, 0.3, 0.26));
  const turret = new THREE.Group();
  turret.position.set(0, 0.36, -0.04);
  turret.add(box(0.3, 0.14, 0.32, mat(c.main), 0, 0, 0));
  turret.add(cyl(0.06, 0.06, 0.05, mat(c.dark), 0.06, 0.09, -0.04));
  const barrel = cyl(0.028, 0.032, 0.44, METAL(), 0, 0.01, 0.36);
  barrel.rotation.x = Math.PI / 2;
  turret.add(barrel);
  turret.name = 'turret';
  g.add(turret);
  g.userData.muzzle = new THREE.Vector3(0, 0.37, 0.56);
  return g;
}

function eliteTank(c) {
  const g = new THREE.Group();
  tracks(g, c, 0.58, 0.8);
  g.add(box(0.52, 0.18, 0.76, mat(c.main), 0, 0.24, 0));
  g.add(box(0.53, 0.04, 0.77, mat(c.accent, { metalness: 0.6, roughness: 0.3 }), 0, 0.34, 0));
  const turret = new THREE.Group();
  turret.position.set(0, 0.43, -0.04);
  turret.add(box(0.36, 0.16, 0.38, mat(c.main), 0, 0, 0));
  turret.add(box(0.2, 0.08, 0.2, mat(c.dark), 0, 0.11, -0.04));
  for (const side of [-1, 1]) {
    const barrel = cyl(0.026, 0.03, 0.46, METAL(), side * 0.06, 0, 0.38);
    barrel.rotation.x = Math.PI / 2;
    turret.add(barrel);
  }
  const antenna = cyl(0.006, 0.006, 0.4, METAL(), -0.13, 0.25, -0.12, 4);
  turret.add(antenna);
  const pennant = box(0.005, 0.06, 0.1, mat(c.accent), -0.13, 0.4, -0.07);
  turret.add(pennant);
  turret.name = 'turret';
  g.add(turret);
  g.userData.muzzle = new THREE.Vector3(0, 0.43, 0.62);
  return g;
}

function artillery(c) {
  const g = new THREE.Group();
  for (const side of [-1, 1]) {
    const w = cyl(0.13, 0.13, 0.06, mat(0x333333), side * 0.2, 0.13, 0, 12);
    w.rotation.z = Math.PI / 2;
    g.add(w);
    const hub = cyl(0.04, 0.04, 0.08, mat(c.dark), side * 0.2, 0.13, 0, 8);
    hub.rotation.z = Math.PI / 2;
    g.add(hub);
    // patas traseras
    const leg = box(0.04, 0.04, 0.42, mat(c.dark), side * 0.08, 0.06, -0.24);
    leg.rotation.y = side * 0.25;
    g.add(leg);
  }
  g.add(box(0.34, 0.06, 0.12, mat(c.main), 0, 0.16, 0));
  g.add(box(0.36, 0.22, 0.03, mat(c.main), 0, 0.27, 0.08)); // escudo
  const gun = new THREE.Group();
  gun.position.set(0, 0.24, 0);
  const barrel = cyl(0.03, 0.04, 0.6, METAL(), 0, 0, 0.18);
  barrel.rotation.x = Math.PI / 2;
  gun.add(barrel);
  gun.add(box(0.1, 0.08, 0.16, mat(c.dark), 0, 0, -0.04));
  gun.rotation.x = -0.45;
  gun.name = 'turret';
  g.add(gun);
  g.userData.muzzle = new THREE.Vector3(0, 0.45, 0.42);
  return g;
}

function recon(c) {
  const g = new THREE.Group();
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const w = cyl(0.08, 0.08, 0.07, mat(0x222222), sx * 0.2, 0.08, sz * 0.2, 10);
    w.rotation.z = Math.PI / 2;
    g.add(w);
  }
  g.add(box(0.36, 0.12, 0.56, mat(c.main), 0, 0.17, 0));
  g.add(box(0.3, 0.06, 0.18, mat(c.dark), 0, 0.25, 0.17)); // capó
  g.add(box(0.32, 0.12, 0.02, mat(0x9fc4d4, { transparent: true, opacity: 0.6 }), 0, 0.3, 0.07)); // parabrisas
  g.add(box(0.06, 0.06, 0.06, mat(c.dark), 0, 0.27, -0.2)); // asiento
  const gun = new THREE.Group();
  gun.position.set(0, 0.36, -0.08);
  gun.add(cyl(0.012, 0.012, 0.16, METAL(), 0, -0.06, 0, 5));
  const b = cyl(0.015, 0.015, 0.2, METAL(), 0, 0.03, 0.08, 6);
  b.rotation.x = Math.PI / 2;
  gun.add(b);
  gun.name = 'turret';
  g.add(gun);
  g.add(box(0.1, 0.1, 0.06, mat(c.dark), 0.12, 0.24, -0.29)); // rueda de repuesto
  g.userData.muzzle = new THREE.Vector3(0, 0.39, 0.1);
  return g;
}

function soldier(c, { commander = false } = {}) {
  const g = new THREE.Group();
  const s = commander ? 1.15 : 1;
  const legs = mat(c.dark);
  g.add(box(0.07, 0.2, 0.08, legs, -0.05 * s, 0.1, 0));
  g.add(box(0.07, 0.2, 0.08, legs, 0.05 * s, 0.1, 0));
  g.add(box(0.2 * s, 0.22 * s, 0.12 * s, mat(c.main), 0, 0.31 * s, 0));
  g.add(box(0.21 * s, 0.03, 0.13 * s, mat(0x3b2a1a), 0, 0.22 * s, 0)); // cinturón
  g.add(mesh(new THREE.SphereGeometry(0.075 * s, 10, 8), SKIN(), 0, 0.5 * s, 0));
  if (commander) {
    // gorra de oficial
    g.add(cyl(0.085 * s, 0.085 * s, 0.05, mat(c.dark), 0, 0.57 * s, 0, 12));
    g.add(box(0.1 * s, 0.015, 0.06, mat(0x111111), 0, 0.55 * s, 0.07));
    g.add(box(0.05, 0.02, 0.01, mat(c.accent, { metalness: 0.7, roughness: 0.3 }), 0, 0.58 * s, 0.086 * s));
    // charreteras
    for (const side of [-1, 1]) g.add(box(0.06, 0.02, 0.1, mat(c.accent, { metalness: 0.7, roughness: 0.3 }), side * 0.1 * s, 0.42 * s, 0));
    // bandera
    const pole = cyl(0.01, 0.01, 0.7, mat(0x6b4e2e), 0.18, 0.35, -0.08, 5);
    g.add(pole);
    const flag = box(0.005, 0.14, 0.22, mat(c.flag), 0.18, 0.62, 0.03);
    flag.name = 'flag';
    g.add(flag);
    // binoculares
    g.add(box(0.08, 0.04, 0.04, mat(0x222222), 0, 0.3 * s, 0.08 * s));
  } else {
    // casco
    const helmet = mesh(new THREE.SphereGeometry(0.09, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), mat(c.main), 0, 0.52, 0);
    g.add(helmet);
    g.add(cyl(0.11, 0.11, 0.015, mat(c.main), 0, 0.52, 0, 12));
    // fusil
    const rifle = new THREE.Group();
    rifle.position.set(0.12, 0.32, 0.06);
    rifle.add(box(0.03, 0.04, 0.22, mat(0x5a3d22), 0, 0, 0));
    rifle.add(cyl(0.01, 0.01, 0.16, METAL(), 0, 0.02, 0.16, 5).rotateX(Math.PI / 2));
    rifle.rotation.x = -0.4;
    g.add(rifle);
    // mochila
    g.add(box(0.14, 0.14, 0.06, mat(0x6b5a3a), 0, 0.33, -0.09));
  }
  g.userData.muzzle = new THREE.Vector3(0.12, 0.4, 0.25);
  return g;
}

export function buildUnit(type, team) {
  const c = TEAM_COLORS[team];
  let g;
  switch (type) {
    case 'tank': g = heavyTank(c); break;
    case 'elite': g = eliteTank(c); break;
    case 'artillery': g = artillery(c); break;
    case 'recon': g = recon(c); break;
    case 'commander': g = soldier(c, { commander: true }); break;
    default: g = soldier(c);
  }
  // base redonda del color del equipo, para distinguir de lejos
  const base = cyl(0.36, 0.38, 0.035, mat(c.dark), 0, 0.018, 0, 24);
  base.receiveShadow = true;
  g.add(base);
  const ring = mesh(new THREE.TorusGeometry(0.37, 0.018, 6, 28), mat(team === 'verde' ? 0x9ccc4a : 0xe8c37a, { emissive: team === 'verde' ? 0x2a4410 : 0x4a3410 }), 0, 0.035, 0);
  ring.rotation.x = Math.PI / 2;
  g.add(ring);
  g.scale.setScalar(1.05);
  return g;
}

// ---------- Escenario decorativo ----------
export function tree(rng) {
  const g = new THREE.Group();
  const h = 0.6 + rng() * 0.6;
  g.add(cyl(0.05, 0.07, h * 0.4, mat(0x5a3d22), 0, h * 0.2, 0, 6));
  const leaf = mat([0x355e2a, 0x2f5224, 0x416b2e][Math.floor(rng() * 3)]);
  for (let i = 0; i < 3; i++) {
    const cone = mesh(new THREE.ConeGeometry(0.32 - i * 0.07, h * 0.45, 7), leaf, 0, h * 0.4 + i * h * 0.22, 0);
    g.add(cone);
  }
  return g;
}

export function ruin(rng) {
  const g = new THREE.Group();
  const wall = mat(0x8c8273);
  const w = 0.8 + rng() * 0.6;
  g.add(box(w, 0.5 + rng() * 0.4, 0.12, wall, 0, 0.3, 0));
  g.add(box(0.12, 0.3 + rng() * 0.5, 0.6, wall, w / 2 - 0.06, 0.25, 0.3));
  for (let i = 0; i < 6; i++) {
    const b = box(0.1 + rng() * 0.12, 0.06 + rng() * 0.08, 0.1 + rng() * 0.1, mat(0x766d60), (rng() - 0.5) * w, 0.04, 0.2 + rng() * 0.4);
    b.rotation.y = rng() * 3;
    g.add(b);
  }
  return g;
}

export function sandbags() {
  const g = new THREE.Group();
  const m = mat(0xa08e64);
  for (let row = 0; row < 2; row++)
    for (let i = 0; i < 4; i++) {
      const b = mesh(new THREE.CapsuleGeometry(0.07, 0.16, 3, 6), m, (i - 1.5) * 0.24 + (row ? 0.12 : 0), 0.07 + row * 0.12, 0);
      b.rotation.z = Math.PI / 2;
      g.add(b);
    }
  return g;
}

export function crate() {
  const g = new THREE.Group();
  g.add(box(0.28, 0.28, 0.28, mat(0x7a5a32), 0, 0.14, 0));
  g.add(box(0.3, 0.04, 0.3, mat(0x5c4224), 0, 0.2, 0));
  return g;
}

export function hedgehog() {
  // erizo checo (barrera antitanque)
  const g = new THREE.Group();
  const m = mat(0x4a4a4a, { metalness: 0.6, roughness: 0.4 });
  for (let i = 0; i < 3; i++) {
    const b = box(0.06, 0.06, 0.6, m, 0, 0.2, 0);
    b.rotation.set(i === 0 ? 0.7 : 0, i === 1 ? 0.7 : 0, i === 2 ? 0.7 : 0);
    if (i === 2) b.rotation.set(-0.7, 1.57, 0);
    g.add(b);
  }
  return g;
}
