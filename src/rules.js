// World War Chess 3D — reglas del juego (lógica pura, sin 3D).
// Las decisiones de diseño están explicadas en REGLAS.md.

export const SIZE = 8;
export const TEAMS = ['verde', 'arena'];

export const UNIT_TYPES = {
  tank: {
    name: 'Tanque Pesado', chess: 'Torre', hp: 2,
    desc: 'Avanza hasta 3 casillas en línea recta (adelante, atrás o a los lados). No salta. Blindado: aguanta 2 golpes.',
  },
  artillery: {
    name: 'Artillería', chess: 'Alfil', hp: 1,
    desc: 'Se mueve en diagonal hasta 3 casillas. Dispara a 2 o 3 casillas en cualquier dirección, por encima de otras unidades, sin moverse. No puede atacar a quien está pegado a ella.',
  },
  recon: {
    name: 'Vehículo de Reconocimiento', chess: 'Caballo', hp: 1,
    desc: 'Se mueve en "L" (2 y 1) y salta por encima de otras unidades.',
  },
  infantry: {
    name: 'Infantería', chess: 'Peón', hp: 1,
    desc: 'Avanza 1 casilla hacia adelante y ataca en diagonal hacia adelante. Si llega al otro lado se convierte en Tanque Élite.',
  },
  commander: {
    name: 'Comandante', chess: 'Rey', hp: 1,
    desc: 'Se mueve 1 casilla en cualquier dirección. ¡Si lo destruyen, se pierde la partida!',
  },
  elite: {
    name: 'Tanque Élite', chess: 'Reina', hp: 2,
    desc: 'Avanza hasta 4 casillas en cualquier dirección (recto o diagonal). No salta. Aguanta 2 golpes.',
  },
};

const BACK_ROW = ['tank', 'recon', 'artillery', 'elite', 'commander', 'artillery', 'recon', 'tank'];

let nextId = 1;
function makeUnit(type, team) {
  return { id: nextId++, type, team, hp: UNIT_TYPES[type].hp };
}

// Verde empieza abajo (filas 0 y 1) y avanza hacia y+; Arena arriba (filas 6 y 7) y avanza hacia y-.
export function newGame() {
  nextId = 1;
  const board = Array.from({ length: SIZE }, () => Array(SIZE).fill(null));
  for (let x = 0; x < SIZE; x++) {
    board[0][x] = makeUnit(BACK_ROW[x], 'verde');
    board[1][x] = makeUnit('infantry', 'verde');
    board[6][x] = makeUnit('infantry', 'arena');
    board[7][x] = makeUnit(BACK_ROW[x], 'arena');
  }
  return { board, turn: 'verde', winner: null, moveCount: 0, lastAction: null };
}

export const forward = (team) => (team === 'verde' ? 1 : -1);
const inside = (x, y) => x >= 0 && y >= 0 && x < SIZE && y < SIZE;
export const at = (state, x, y) => (inside(x, y) ? state.board[y][x] : null);
export const enemyOf = (team) => (team === 'verde' ? 'arena' : 'verde');

const ORTHO = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const DIAG = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
const ALL8 = [...ORTHO, ...DIAG];
const KNIGHT = [[1, 2], [2, 1], [-1, 2], [-2, 1], [1, -2], [2, -1], [-1, -2], [-2, -1]];

// Acciones posibles de la unidad en (x, y).
// kind: 'move' (casilla vacía), 'attack' (golpe cuerpo a cuerpo), 'fire' (disparo a distancia de la artillería).
export function actionsFor(state, x, y) {
  const u = at(state, x, y);
  if (!u) return [];
  const out = [];
  const add = (tx, ty, kind) => out.push({ from: [x, y], to: [tx, ty], kind });

  const slide = (dirs, range) => {
    for (const [dx, dy] of dirs) {
      for (let i = 1; i <= range; i++) {
        const tx = x + dx * i, ty = y + dy * i;
        if (!inside(tx, ty)) break;
        const t = at(state, tx, ty);
        if (!t) { add(tx, ty, 'move'); continue; }
        if (t.team !== u.team) add(tx, ty, 'attack');
        break; // no salta
      }
    }
  };

  switch (u.type) {
    case 'tank': slide(ORTHO, 3); break;
    case 'elite': slide(ALL8, 4); break;
    case 'commander': slide(ALL8, 1); break;
    case 'artillery': {
      // Se mueve en diagonal sin atravesar unidades, y no ataca cuerpo a cuerpo.
      for (const [dx, dy] of DIAG) {
        for (let i = 1; i <= 3; i++) {
          const tx = x + dx * i, ty = y + dy * i;
          if (!inside(tx, ty) || at(state, tx, ty)) break;
          add(tx, ty, 'move');
        }
      }
      // Disparo en arco: 2 o 3 casillas en las 8 direcciones, por encima de otras unidades.
      for (const [dx, dy] of ALL8) {
        for (const i of [2, 3]) {
          const tx = x + dx * i, ty = y + dy * i;
          const t = at(state, tx, ty);
          if (t && t.team !== u.team) add(tx, ty, 'fire');
        }
      }
      break;
    }
    case 'recon': {
      for (const [dx, dy] of KNIGHT) {
        const tx = x + dx, ty = y + dy;
        if (!inside(tx, ty)) continue;
        const t = at(state, tx, ty);
        if (!t) add(tx, ty, 'move');
        else if (t.team !== u.team) add(tx, ty, 'attack');
      }
      break;
    }
    case 'infantry': {
      const f = forward(u.team);
      if (inside(x, y + f) && !at(state, x, y + f)) add(x, y + f, 'move');
      for (const dx of [-1, 1]) {
        const t = at(state, x + dx, y + f);
        if (t && t.team !== u.team) add(x + dx, y + f, 'attack');
      }
      break;
    }
  }
  return out;
}

export function allActions(state, team) {
  const out = [];
  for (let y = 0; y < SIZE; y++)
    for (let x = 0; x < SIZE; x++) {
      const u = state.board[y][x];
      if (u && u.team === team) out.push(...actionsFor(state, x, y));
    }
  return out;
}

export function isLegal(state, team, from, to) {
  if (state.winner || state.turn !== team) return null;
  const u = at(state, from[0], from[1]);
  if (!u || u.team !== team) return null;
  return actionsFor(state, from[0], from[1]).find((a) => a.to[0] === to[0] && a.to[1] === to[1]) || null;
}

export const clone = (state) => JSON.parse(JSON.stringify(state));

// Aplica una acción y devuelve { state, result } con lo que pasó (para animarlo).
// Cada ataque quita 1 punto de vida. Si el objetivo queda destruido, el atacante cuerpo a cuerpo
// avanza a su casilla (como en ajedrez). Si sobrevive, el atacante se queda donde estaba.
export function apply(state, action) {
  const s = clone(state);
  const [fx, fy] = action.from, [tx, ty] = action.to;
  const u = s.board[fy][fx];
  const result = { kind: action.kind, from: action.from, to: action.to, unitId: u.id, unitType: u.type, team: u.team };

  if (action.kind === 'move') {
    s.board[ty][tx] = u; s.board[fy][fx] = null;
    result.moved = true;
  } else {
    const t = s.board[ty][tx];
    t.hp -= 1;
    result.targetId = t.id; result.targetType = t.type; result.targetHp = t.hp;
    if (t.hp <= 0) {
      result.destroyed = true;
      s.board[ty][tx] = null;
      if (t.type === 'commander') s.winner = u.team;
      if (action.kind === 'attack') { s.board[ty][tx] = u; s.board[fy][fx] = null; result.moved = true; }
    }
  }

  // Ascenso de la infantería al llegar al otro lado.
  if (result.moved && u.type === 'infantry') {
    const lastRow = u.team === 'verde' ? SIZE - 1 : 0;
    if (ty === lastRow) {
      u.type = 'elite'; u.hp = UNIT_TYPES.elite.hp;
      result.promoted = true;
    }
  }

  s.moveCount += 1;
  if (!s.winner) {
    s.turn = enemyOf(s.turn);
    if (allActions(s, s.turn).length === 0) s.winner = 'empate';
  }
  s.lastAction = result;
  return { state: s, result };
}

// ¿El comandante de "team" puede ser destruido en la próxima jugada del rival?
export function commanderInDanger(state, team) {
  let pos = null;
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
    const u = state.board[y][x];
    if (u && u.team === team && u.type === 'commander') pos = [x, y];
  }
  if (!pos) return false;
  return allActions(state, enemyOf(team)).some((a) => a.kind !== 'move' && a.to[0] === pos[0] && a.to[1] === pos[1]);
}
