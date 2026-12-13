// world.js — Canopy Command rules core: terrain, classes, maps, battle
// state, movement, forecasts, attacks, abilities and turn flow.
// Pure logic (no DOM), so the bot simulation in sim-test.mjs drives the
// exact same code the player uses.

import { makeRng, todaySeed } from './random.js';

export const COLS = 10;
export const ROWS = 8;

export const TERRAIN = {
  '.': { name: 'Plank deck', cost: 1, note: 'open ground' },
  C: { name: 'Canopy cover', cost: 1, cover: true, note: '-25 hit taken, -2 dmg' },
  P: { name: 'High perch', cost: 1, perch: true, note: '+1 range, +2 dmg, +10 hit' },
  V: { name: 'Vine tangle', cost: 2, vine: true, note: 'slow: 2 move, -10 hit' },
  S: { name: 'Sun shrine', cost: 1, shrine: true, note: 'heal 4 at turn start' },
  ' ': { name: 'Open sky', cost: Infinity, gap: true, note: 'impassable' },
};

export const CLASSES = {
  blade: {
    name: 'Bladewarden', hero: 'Kessa', hp: 32, move: 4, rMin: 1, rMax: 1,
    dmg: 9, hit: 90, init: 6, color: '#e4572e', dark: '#8f2f14', glyph: 'BW',
    weapon: 'Sunblade', ability: 'Cleave', abilityCd: 3,
    abilityNote: 'Hit every adjacent enemy for 6.',
  },
  bow: {
    name: 'Skybow', hero: 'Tilo', hp: 21, move: 4, rMin: 2, rMax: 4,
    dmg: 8, hit: 86, init: 9, color: '#f2a71b', dark: '#9a6508', glyph: 'SB',
    weapon: 'Harbor longbow', ability: 'Pinning Shot', abilityCd: 2,
    abilityNote: '5 dmg and root: target move -3 next turn.',
  },
  storm: {
    name: 'Stormcaller', hero: 'Vey', hp: 19, move: 3, rMin: 1, rMax: 3,
    dmg: 7, hit: 82, init: 7, color: '#7b4fd0', dark: '#472a7d', glyph: 'SC',
    weapon: 'Storm rod', ability: 'Chain Lightning', abilityCd: 3,
    abilityNote: 'Lightning arcs 6 / 4 / 3 to 3 chained foes.',
  },
  tide: {
    name: 'Tidepriest', hero: 'Mara', hp: 23, move: 4, rMin: 1, rMax: 2,
    dmg: 5, hit: 86, init: 5, color: '#12908a', dark: '#0a5754', glyph: 'TP',
    weapon: 'Tide mace', ability: 'Mend', abilityCd: 2,
    abilityNote: 'Heal an ally 13 and shield them for 4.',
  },
  grapple: {
    name: 'Grappler', hero: 'Odo', hp: 27, move: 5, rMin: 1, rMax: 2,
    dmg: 6, hit: 90, init: 8, color: '#3f9e2c', dark: '#25631a', glyph: 'GR',
    weapon: 'Skyhook chain', ability: 'Skyhook', abilityCd: 2,
    abilityNote: 'Yank a foe within 3 beside you, or swap an ally.',
  },
};

export const ENEMIES = {
  raider: { name: 'Raider', hp: 16, move: 4, rMin: 1, rMax: 1, dmg: 7, hit: 80, init: 6, color: '#d93b3b', dark: '#7d1d1d', glyph: 'RA', weapon: 'Boarding axe' },
  crossbow: { name: 'Crossbow', hp: 13, move: 3, rMin: 2, rMax: 3, dmg: 6, hit: 76, init: 7, color: '#c22e5e', dark: '#701737', glyph: 'XB', weapon: 'Deck crossbow' },
  brute: { name: 'Brute', hp: 32, move: 3, rMin: 1, rMax: 1, dmg: 11, hit: 72, init: 3, color: '#a81f2d', dark: '#5e1018', glyph: 'BR', weapon: 'Anchor maul' },
  shaman: { name: 'Shaman', hp: 15, move: 3, rMin: 1, rMax: 3, dmg: 6, hit: 76, init: 5, color: '#8e2fa8', dark: '#521a63', glyph: 'SH', weapon: 'Hex gourd' },
  warden: { name: 'Skyharbor Warden', hp: 42, move: 3, rMin: 1, rMax: 2, dmg: 10, hit: 80, init: 4, color: '#7d1420', dark: '#420a11', glyph: 'WD', weapon: 'Harbor halberd', boss: true },
};

export const RELICS = [
  { id: 'sunforged', name: 'Sunforged Edge', note: 'Whole squad +2 damage.', icon: '☀' },
  { id: 'barkplate', name: 'Barkplate Vests', note: 'Whole squad +7 max HP, heal 7.', icon: '▣' },
  { id: 'windboots', name: 'Windwing Boots', note: 'Whole squad +1 move.', icon: '»' },
  { id: 'hawkeye', name: 'Hawkeye Lens', note: 'Whole squad +10 hit.', icon: '◎' },
  { id: 'stormcell', name: 'Stormcell Charm', note: 'Abilities recharge 1 turn faster.', icon: 'ϟ' },
  { id: 'feast', name: 'Harbor Feast', note: 'Fully heal the squad now.', icon: '✚' },
];

// Terrain maps. Letters per TERRAIN; player starts left, foes right.
export const MAPS = [
  {
    name: 'Sunfall Dock', sky: 'day', objective: 'rout',
    objectiveText: 'Rout the raiders — defeat every foe',
    grid: [
      '..C....C..',
      '.P..VV...C',
      '....CC....',
      '..V....P..',
      '..V..CC...',
      '....C...P.',
      '.P...VV...',
      '..C....C..',
    ],
    squad: [[0, 1], [0, 3], [1, 4], [0, 5], [1, 6]],
    foes: [['raider', 8, 1], ['crossbow', 9, 2], ['raider', 7, 4], ['shaman', 9, 5], ['raider', 8, 6], ['crossbow', 9, 0]],
  },
  {
    name: 'Vinebridge Shrine', sky: 'day', objective: 'hold', holdTurns: 5,
    objectiveText: 'Hold the Sun Shrine for 5 turns (or rout them)',
    grid: [
      '..C.  .C..',
      '.P..  ..C.',
      '...VSSV...',
      '..C.SS.C..',
      '..V....V..',
      '.C..VV..P.',
      '....CC....',
      '.P......C.',
    ],
    squad: [[0, 1], [1, 3], [0, 4], [1, 5], [0, 6]],
    foes: [['raider', 8, 1], ['brute', 8, 4], ['crossbow', 9, 2], ['shaman', 9, 6], ['raider', 7, 6], ['crossbow', 9, 0], ['raider', 8, 7]],
  },
  {
    name: 'Skyharbor Crown', sky: 'sunset', objective: 'boss',
    objectiveText: 'Defeat the Skyharbor Warden',
    grid: [
      '.C...P..C.',
      '..V....V..',
      '.P.CC.C.P.',
      '....SS....',
      '..V....V..',
      '.C..CC..C.',
      '..P....P..',
      '.C..VV..C.',
    ],
    squad: [[0, 1], [0, 3], [1, 4], [0, 5], [1, 6]],
    foes: [['warden', 8, 3], ['brute', 7, 5], ['crossbow', 9, 1], ['shaman', 9, 6], ['raider', 7, 1], ['raider', 7, 6], ['crossbow', 9, 7]],
  },
];

let uid = 1;
function makeUnit(side, key, x, y, mods) {
  const base = side === 'player' ? CLASSES[key] : ENEMIES[key];
  const u = {
    id: uid++, side, key, x, y,
    name: base.hero || base.name, clsName: base.name,
    hp: base.hp, maxhp: base.hp, move: base.move,
    rMin: base.rMin, rMax: base.rMax, dmg: base.dmg, hit: base.hit,
    init: base.init, color: base.color, dark: base.dark, glyph: base.glyph,
    weapon: base.weapon, boss: !!base.boss,
    ability: base.ability || null, abilityCd: base.abilityCd || 0,
    abilityNote: base.abilityNote || '',
    cd: 0, shield: 0, slow: 0, moved: false, acted: false, alive: true,
    intent: null, flash: 0, bob: (uid * 0.7) % 6.28,
  };
  if (side === 'player' && mods) {
    u.dmg += mods.dmg; u.maxhp += mods.hp; u.hp += mods.hp;
    u.move += mods.move; u.hit += mods.hit;
    u.abilityCd = Math.max(1, u.abilityCd - mods.cd);
  }
  return u;
}

export function newCampaign(seed) {
  uid = 1;
  return {
    seed: seed || todaySeed(),
    rng: makeRng(seed || todaySeed()),
    screen: 'title', // title | battle | upgrade | victory | defeat
    mapIndex: 0,
    mods: { dmg: 0, hp: 0, move: 0, hit: 0, cd: 0 },
    relics: [],
    squadHp: null, // carried between maps: {key: hp}
    battle: null,
    upgradeChoices: [],
    log: [],
    t: 0,
    stats: { kills: 0, shots: 0, hits: 0, turns: 0 },
  };
}

export function startBattle(state, mapIndex) {
  const map = MAPS[mapIndex];
  const squadKeys = ['blade', 'bow', 'storm', 'tide', 'grapple'];
  const units = [];
  squadKeys.forEach((key, i) => {
    const [x, y] = map.squad[i];
    const u = makeUnit('player', key, x, y, state.mods);
    if (state.squadHp && state.squadHp[key] != null) {
      u.hp = Math.max(1, Math.min(u.maxhp, state.squadHp[key]));
    }
    units.push(u);
  });
  for (const [key, x, y] of map.foes) units.push(makeUnit('enemy', key, x, y, null));
  state.battle = {
    map, mapIndex, units,
    turn: 1, phase: 'player', // player | enemy | won | lost
    selectedId: units[0].id, hover: null, mode: 'move', // move | attack | ability
    forecastFor: null, message: map.objectiveText, floaters: [], beams: [],
    holdLeft: map.holdTurns || 0,
  };
  state.screen = 'battle';
  refreshIntents(state);
  return state.battle;
}

export const tileAt = (b, x, y) =>
  x < 0 || y < 0 || x >= COLS || y >= ROWS ? ' ' : b.map.grid[y][x];
export const unitAt = (b, x, y) => b.units.find((u) => u.alive && u.x === x && u.y === y) || null;
export const byId = (b, id) => b.units.find((u) => u.id === id) || null;
export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
export const players = (b) => b.units.filter((u) => u.side === 'player' && u.alive);
export const enemies = (b) => b.units.filter((u) => u.side === 'enemy' && u.alive);

export function rangeOf(b, u) {
  const perch = tileAt(b, u.x, u.y) === 'P' ? 1 : 0;
  return { min: u.rMin, max: u.rMax + perch };
}

// BFS movement: returns Map "x,y" -> cost for every reachable tile.
export function moveTiles(b, u) {
  const budget = Math.max(1, u.move - (u.slow > 0 ? 3 : 0));
  const seen = new Map([[`${u.x},${u.y}`, 0]]);
  const queue = [[u.x, u.y, 0]];
  while (queue.length) {
    const [x, y, c] = queue.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      const t = TERRAIN[tileAt(b, nx, ny)];
      if (!t || t.gap) continue;
      const nc = c + t.cost;
      if (nc > budget) continue;
      const key = `${nx},${ny}`;
      if (seen.has(key) && seen.get(key) <= nc) continue;
      const occ = unitAt(b, nx, ny);
      if (occ && occ.id !== u.id) continue;
      seen.set(key, nc);
      queue.push([nx, ny, nc]);
    }
  }
  seen.delete(`${u.x},${u.y}`);
  return seen;
}

export function attackTiles(b, u) {
  const { min, max } = rangeOf(b, u);
  const tiles = [];
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    const d = Math.abs(x - u.x) + Math.abs(y - u.y);
    if (d >= min && d <= max && tileAt(b, x, y) !== ' ') tiles.push([x, y]);
  }
  return tiles;
}

export function isFlanked(b, attacker, target) {
  if (dist(attacker, target) !== 1) return false;
  return b.units.some((u) => u.alive && u.side === attacker.side && u.id !== attacker.id
    && Math.abs(u.x - target.x) + Math.abs(u.y - target.y) === 1);
}

// Full damage forecast: everything the preview card shows.
export function forecast(b, attacker, target) {
  const aTile = tileAt(b, attacker.x, attacker.y);
  const tTile = tileAt(b, target.x, target.y);
  const flank = isFlanked(b, attacker, target);
  let hit = attacker.hit;
  const notes = [];
  if (aTile === 'P') { hit += 10; notes.push('perch +10'); }
  if (aTile === 'V') { hit -= 10; notes.push('vines -10'); }
  if (tTile === 'C') { hit -= 25; notes.push('cover -25'); }
  if (flank) { hit += 15; notes.push('flank +15'); }
  hit = Math.max(5, Math.min(100, hit));
  let dmg = attacker.dmg + (aTile === 'P' ? 2 : 0) + (flank ? 2 : 0);
  if (tTile === 'C') dmg = Math.max(1, dmg - 2);
  const crit = Math.round(dmg * 1.5);
  // counterattack if target survives and attacker is in its range
  const tr = rangeOf(b, target);
  const d = dist(attacker, target);
  let counter = null;
  if (target.hp - dmg > 0 && d >= tr.min && d <= tr.max) {
    counter = { dmg: Math.max(1, Math.round(target.dmg / 2)), hit: Math.max(5, target.hit - 20) };
  }
  return {
    hit, dmg, crit, critChance: 10, flank, notes, counter,
    lethal: dmg >= target.hp + target.shield,
  };
}

function addFloater(b, x, y, text, color) {
  b.floaters.push({ x, y, text, color, t: 0 });
}
function addBeam(b, x1, y1, x2, y2, color) {
  b.beams.push({ x1, y1, x2, y2, color, t: 0 });
}

export function applyDamage(state, target, amount, sourceName) {
  const b = state.battle;
  let left = amount;
  if (target.shield > 0) {
    const absorbed = Math.min(target.shield, left);
    target.shield -= absorbed; left -= absorbed;
  }
  target.hp -= left;
  target.flash = 1;
  if (target.hp <= 0 && target.alive) {
    target.hp = 0; target.alive = false; target.intent = null;
    addFloater(b, target.x, target.y, 'DOWN!', '#ffffff');
    state.log.unshift(`${target.name} is down${sourceName ? ` (${sourceName})` : ''}`);
    if (target.side === 'enemy') state.stats.kills++;
  }
  checkEnd(state);
}

export function doAttack(state, attacker, target) {
  const b = state.battle;
  const f = forecast(b, attacker, target);
  attacker.acted = true;
  state.stats.shots++;
  addBeam(b, attacker.x, attacker.y, target.x, target.y, attacker.side === 'player' ? '#ffd34d' : '#ff6b5e');
  let result;
  if (state.rng.chance(f.hit)) {
    state.stats.hits++;
    const crit = state.rng.chance(f.critChance);
    const dmg = crit ? f.crit : f.dmg;
    addFloater(b, target.x, target.y, crit ? `CRIT ${dmg}` : `-${dmg}`, crit ? '#ffd34d' : '#ffffff');
    state.log.unshift(`${attacker.name} hits ${target.name} for ${dmg}${crit ? ' (crit)' : ''}`);
    applyDamage(state, target, dmg, attacker.name);
    result = { hit: true, dmg, crit };
  } else {
    const why = tileAt(b, target.x, target.y) === 'C' ? 'MISS — canopy cover!' : 'MISS!';
    addFloater(b, target.x, target.y, why, '#bfe9ff');
    state.log.unshift(`${attacker.name} misses ${target.name} (${f.hit}% shot)`);
    result = { hit: false, dmg: 0 };
  }
  if (f.counter && target.alive && attacker.alive && b.phase !== 'won' && b.phase !== 'lost') {
    if (state.rng.chance(f.counter.hit)) {
      addFloater(b, attacker.x, attacker.y, `counter -${f.counter.dmg}`, '#ffb3a7');
      applyDamage(state, attacker, f.counter.dmg, `${target.name} counter`);
    } else {
      addFloater(b, attacker.x, attacker.y, 'counter misses', '#bfe9ff');
    }
  }
  refreshIntents(state);
  return result;
}

export function abilityTargets(b, u) {
  if (!u.ability || u.cd > 0 || u.acted) return [];
  if (u.key === 'blade') return enemies(b).filter((e) => dist(u, e) === 1);
  if (u.key === 'bow') return enemies(b).filter((e) => { const d = dist(u, e); return d >= 2 && d <= 4 + (tileAt(b, u.x, u.y) === 'P' ? 1 : 0); });
  if (u.key === 'storm') return enemies(b).filter((e) => dist(u, e) <= 3);
  if (u.key === 'tide') return players(b).filter((a) => dist(u, a) <= 3);
  if (u.key === 'grapple') return b.units.filter((t) => t.alive && t.id !== u.id && dist(u, t) <= 3 && dist(u, t) >= 2);
  return [];
}

export function chainTargets(b, first) {
  const chain = [first];
  let from = first;
  for (let i = 0; i < 2; i++) {
    const next = enemies(b)
      .filter((e) => !chain.includes(e) && dist(from, e) <= 2)
      .sort((a, c) => dist(from, a) - dist(from, c))[0];
    if (!next) break;
    chain.push(next); from = next;
  }
  return chain;
}

export function doAbility(state, u, target) {
  const b = state.battle;
  u.acted = true;
  u.cd = u.abilityCd;
  if (u.key === 'blade') {
    const foes = enemies(b).filter((e) => dist(u, e) === 1);
    addFloater(b, u.x, u.y, 'CLEAVE!', '#ffd34d');
    for (const e of foes) { addBeam(b, u.x, u.y, e.x, e.y, '#ffb03a'); applyDamage(state, e, 6, 'Cleave'); }
    state.log.unshift(`${u.name} cleaves ${foes.length} foes`);
  } else if (u.key === 'bow') {
    addBeam(b, u.x, u.y, target.x, target.y, '#ffd34d');
    target.slow = 1;
    addFloater(b, target.x, target.y, 'PINNED!', '#ffe9a8');
    applyDamage(state, target, 5, 'Pinning Shot');
  } else if (u.key === 'storm') {
    const chain = chainTargets(b, target);
    const dmgs = [6, 4, 3];
    let from = u;
    chain.forEach((e, i) => {
      addBeam(b, from.x, from.y, e.x, e.y, '#c9a6ff');
      addFloater(b, e.x, e.y, `ϟ ${dmgs[i]}`, '#e3d0ff');
      applyDamage(state, e, dmgs[i], 'Chain Lightning');
      from = e;
    });
    state.log.unshift(`${u.name} chains lightning through ${chain.length} foes`);
  } else if (u.key === 'tide') {
    target.hp = Math.min(target.maxhp, target.hp + 13);
    target.shield += 4;
    addBeam(b, u.x, u.y, target.x, target.y, '#7fe8d8');
    addFloater(b, target.x, target.y, '+13 ✚ shield', '#a8ffe9');
    state.log.unshift(`${u.name} mends ${target.name}`);
  } else if (u.key === 'grapple') {
    addBeam(b, u.x, u.y, target.x, target.y, '#b6f09a');
    if (target.side === 'enemy') {
      const spots = [[1, 0], [-1, 0], [0, 1], [0, -1]]
        .map(([dx, dy]) => [u.x + dx, u.y + dy])
        .filter(([x, y]) => tileAt(b, x, y) !== ' ' && !unitAt(b, x, y));
      if (spots.length) { [target.x, target.y] = spots[0]; addFloater(b, target.x, target.y, 'YANKED!', '#d8ffb0'); }
    } else {
      [u.x, target.x] = [target.x, u.x];
      [u.y, target.y] = [target.y, u.y];
      addFloater(b, u.x, u.y, 'SWAP!', '#d8ffb0');
    }
    state.log.unshift(`${u.name} skyhooks ${target.name}`);
  }
  refreshIntents(state);
  checkEnd(state);
}

export function moveUnit(state, u, x, y) {
  u.x = x; u.y = y; u.moved = true;
  refreshIntents(state);
}

// Enemy intent: who each foe plans to hit next enemy phase, telegraphed
// during the player turn. Recomputed whenever the board changes.
export function planEnemy(b, e) {
  const targets = players(b);
  if (!targets.length) return null;
  if (e.key === 'shaman') {
    const wounded = enemies(b).filter((a) => a.id !== e.id && a.hp < a.maxhp * 0.55)
      .sort((a, c) => a.hp / a.maxhp - c.hp / c.maxhp)[0];
    if (wounded && dist(e, wounded) <= 4) return { kind: 'heal', targetId: wounded.id, dmg: 0 };
  }
  // best reachable shot: prefer lethal, then lowest target hp, then cover
  let best = null;
  const reach = moveTiles(b, e);
  const spots = [[e.x, e.y], ...[...reach.keys()].map((k) => k.split(',').map(Number))];
  for (const [sx, sy] of spots) {
    const ghost = { ...e, x: sx, y: sy };
    const r = rangeOf(b, ghost);
    for (const t of targets) {
      const d = Math.abs(sx - t.x) + Math.abs(sy - t.y);
      if (d < r.min || d > r.max) continue;
      const f = forecast(b, ghost, t);
      const score = (f.lethal ? 1000 : 0) + f.dmg * 4 + f.hit / 5 - t.hp
        + (tileAt(b, sx, sy) === 'C' ? 6 : 0) + (tileAt(b, sx, sy) === 'P' ? 4 : 0);
      if (!best || score > best.score) best = { kind: 'attack', targetId: t.id, dmg: f.dmg, hit: f.hit, moveTo: [sx, sy], score };
    }
  }
  if (best) return best;
  // otherwise advance toward the weakest reachable hero
  const weak = [...targets].sort((a, c) => a.hp - c.hp)[0];
  let bestSpot = [e.x, e.y], bestScore = -Infinity;
  for (const [sx, sy] of spots) {
    const d = Math.abs(sx - weak.x) + Math.abs(sy - weak.y);
    const score = -d * 10 + (tileAt(b, sx, sy) === 'C' ? 6 : 0);
    if (score > bestScore) { bestScore = score; bestSpot = [sx, sy]; }
  }
  return { kind: 'advance', targetId: weak.id, dmg: 0, moveTo: bestSpot };
}

export function refreshIntents(state) {
  const b = state.battle;
  if (!b || b.phase === 'won' || b.phase === 'lost') return;
  for (const e of enemies(b)) e.intent = planEnemy(b, e);
}

export function checkEnd(state) {
  const b = state.battle;
  if (!b || b.phase === 'won' || b.phase === 'lost') return;
  const map = b.map;
  const bossDown = map.objective === 'boss' && !enemies(b).some((e) => e.boss);
  if (enemies(b).length === 0 || bossDown || (map.objective === 'hold' && b.holdLeft <= 0)) {
    b.phase = 'won';
    state.squadHp = {};
    for (const p of b.units.filter((u) => u.side === 'player')) {
      state.squadHp[p.key] = p.alive ? Math.min(p.maxhp, p.hp + 10) : Math.ceil(p.maxhp * 0.4);
    }
    if (b.mapIndex >= MAPS.length - 1) state.screen = 'victory';
    else {
      state.screen = 'upgrade';
      state.upgradeChoices = state.rng.shuffle(RELICS).slice(0, 3);
    }
  } else if (players(b).length === 0) {
    b.phase = 'lost';
    state.screen = 'defeat';
  }
}

export function applyRelic(state, relic) {
  state.relics.push(relic);
  if (relic.id === 'sunforged') state.mods.dmg += 2;
  if (relic.id === 'barkplate') {
    state.mods.hp += 7;
    if (state.squadHp) for (const k in state.squadHp) state.squadHp[k] += 7;
  }
  if (relic.id === 'windboots') state.mods.move += 1;
  if (relic.id === 'hawkeye') state.mods.hit += 10;
  if (relic.id === 'stormcell') state.mods.cd += 1;
  if (relic.id === 'feast' && state.squadHp) {
    for (const k in state.squadHp) state.squadHp[k] = 999;
  }
  state.mapIndex++;
  startBattle(state, state.mapIndex);
}

// Enemy phase, resolved in initiative order. Returns narration lines.
export function runEnemyPhase(state) {
  const b = state.battle;
  const lines = [];
  const order = enemies(b).sort((a, c) => c.init - a.init);
  for (const e of order) {
    if (!e.alive || b.phase === 'won' || b.phase === 'lost') continue;
    const plan = planEnemy(b, e);
    if (!plan) continue;
    if (plan.moveTo && (plan.moveTo[0] !== e.x || plan.moveTo[1] !== e.y)
      && !unitAt(b, plan.moveTo[0], plan.moveTo[1])) {
      e.x = plan.moveTo[0]; e.y = plan.moveTo[1];
    }
    const target = byId(b, plan.targetId);
    if (!target || !target.alive) continue;
    if (plan.kind === 'heal') {
      target.hp = Math.min(target.maxhp, target.hp + 8);
      addFloater(b, target.x, target.y, '+8 ✚', '#e3b0ff');
      lines.push(`${e.name} heals ${target.name}`);
    } else if (plan.kind === 'attack') {
      const r = rangeOf(b, e);
      const d = dist(e, target);
      if (d >= r.min && d <= r.max) {
        const res = doAttack(state, e, target);
        lines.push(res.hit ? `${e.name} hits ${target.name} for ${res.dmg}` : `${e.name} misses ${target.name}`);
      }
    }
    e.acted = true;
  }
  return lines;
}

export function endPlayerTurn(state) {
  const b = state.battle;
  if (b.phase !== 'player') return [];
  b.phase = 'enemy';
  const lines = runEnemyPhase(state);
  if (b.phase === 'won' || b.phase === 'lost') return lines;
  // new round
  b.turn++;
  state.stats.turns++;
  if (b.map.objective === 'hold') {
    const onShrine = players(b).some((p) => tileAt(b, p.x, p.y) === 'S');
    if (onShrine) b.holdLeft = Math.max(0, b.holdLeft - 1);
    b.message = onShrine
      ? `Shrine held! ${b.holdLeft} more turn${b.holdLeft === 1 ? '' : 's'}`
      : 'Stand a hero on the shrine to count the hold!';
    checkEnd(state);
    if (b.phase === 'won') return lines;
  }
  for (const u of b.units) {
    u.moved = false; u.acted = false;
    if (u.cd > 0) u.cd--;
    if (u.slow > 0 && u.side === 'enemy') u.slow--;
    if (u.alive && tileAt(b, u.x, u.y) === 'S' && u.hp < u.maxhp) {
      u.hp = Math.min(u.maxhp, u.hp + 4);
      addFloater(b, u.x, u.y, '+4 shrine', '#ffe9a8');
    }
  }
  b.phase = 'player';
  const first = players(b).find((p) => !p.acted);
  if (first) b.selectedId = first.id;
  b.mode = 'move';
  refreshIntents(state);
  return lines;
}

export function turnOrder(b) {
  return b.units.filter((u) => u.alive).sort((a, c) =>
    c.init - a.init || (a.side === 'player' ? -1 : 1));
}
