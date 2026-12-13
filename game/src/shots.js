// shots.js — deterministic screenshot staging through the real rules:
// battles are started normally, then units are walked into the exact
// mid-fight moment each shot must show (forecast up, intents telegraphed).

import { startBattle, refreshIntents, RELICS } from './world.js';

function place(b, key, x, y, hp) {
  const u = b.units.find((v) => v.key === key && v.alive);
  if (!u) return null;
  u.x = x; u.y = y;
  if (hp != null) u.hp = hp;
  return u;
}
function placeNth(b, key, n, x, y, hp) {
  const u = b.units.filter((v) => v.key === key)[n];
  if (!u) return null;
  u.x = x; u.y = y;
  if (hp != null) u.hp = hp;
  return u;
}

function cover(state) {
  const b = startBattle(state, 0);
  b.turn = 3;
  state.stats = { kills: 1, shots: 9, hits: 7, turns: 2 };
  state.relics = [RELICS[3]];
  const blade = place(b, 'blade', 4, 3, 26);
  place(b, 'bow', 1, 1, 21);          // on the perch
  place(b, 'storm', 5, 4, 15);        // flanking the raider
  place(b, 'tide', 1, 4, 23);
  place(b, 'grapple', 5, 6, 19);
  const raider = placeNth(b, 'raider', 0, 5, 3, 11);
  placeNth(b, 'raider', 1, 6, 5, 16);
  placeNth(b, 'raider', 2, 7, 6, 9);
  placeNth(b, 'crossbow', 0, 8, 2, 13);
  placeNth(b, 'crossbow', 1, 9, 0, 13);
  place(b, 'shaman', 8, 5, 15);
  b.units.find((u) => u.key === 'storm').cd = 1;
  b.units.find((u) => u.key === 'tide').shield = 4;
  b.selectedId = blade.id;
  b.mode = 'move';
  b.forecastFor = raider.id;
  b.hover = { x: 5, y: 3 };
  b.beams.push({ x1: 1, y1: 1, x2: 5, y2: 3, color: '#ffd34d', t: 0.15 });
  b.floaters.push({ x: 7, y: 6, text: '-7', color: '#ffffff', t: 0.35 });
  state.log.unshift('Tilo hits Raider for 7 from the perch');
  refreshIntents(state);
}

function ability(state) {
  const b = startBattle(state, 0);
  b.turn = 2;
  state.stats = { kills: 0, shots: 5, hits: 4, turns: 1 };
  place(b, 'blade', 3, 2, 30);
  place(b, 'bow', 1, 1, 21);
  const storm = place(b, 'storm', 4, 4, 19);
  place(b, 'tide', 2, 5, 20);
  place(b, 'grapple', 3, 6, 27);
  const r1 = placeNth(b, 'raider', 0, 6, 3, 14);
  placeNth(b, 'raider', 1, 7, 4, 16);
  placeNth(b, 'raider', 2, 6, 5, 12);
  placeNth(b, 'crossbow', 0, 8, 2, 13);
  placeNth(b, 'crossbow', 1, 9, 6, 10);
  place(b, 'shaman', 8, 5, 15);
  b.selectedId = storm.id;
  b.mode = 'ability';
  b.forecastFor = r1.id;
  b.hover = { x: 6, y: 3 };
  b.beams.push({ x1: 4, y1: 4, x2: 6, y2: 3, color: '#c9a6ff', t: 0.1 });
  b.beams.push({ x1: 6, y1: 3, x2: 7, y2: 4, color: '#c9a6ff', t: 0.2 });
  b.beams.push({ x1: 7, y1: 4, x2: 6, y2: 5, color: '#c9a6ff', t: 0.3 });
  b.floaters.push({ x: 6, y: 3, text: 'ϟ 6', color: '#e3d0ff', t: 0.62 });
  b.floaters.push({ x: 7, y: 4, text: 'ϟ 4', color: '#e3d0ff', t: 0.8 });
  state.log.unshift('Vey readies Chain Lightning — 3 foes in the arc');
  refreshIntents(state);
}

function boss(state) {
  state.relics = [RELICS[0], RELICS[4]];
  state.mods.dmg = 2; state.mods.cd = 1;
  const b = startBattle(state, 2);
  b.turn = 4;
  state.stats = { kills: 11, shots: 26, hits: 20, turns: 9 };
  const blade = place(b, 'blade', 5, 3, 24);
  place(b, 'bow', 2, 2, 17);          // perch
  place(b, 'storm', 4, 5, 14);
  place(b, 'tide', 4, 3, 21);         // on the shrine
  place(b, 'grapple', 5, 5, 22);
  const warden = place(b, 'warden', 6, 3, 41);
  place(b, 'brute', 7, 5, 28);
  placeNth(b, 'crossbow', 0, 8, 1, 13);
  placeNth(b, 'crossbow', 1, 8, 6, 9);
  place(b, 'shaman', 8, 4, 15);
  placeNth(b, 'raider', 0, 7, 1, 12);
  placeNth(b, 'raider', 1, 7, 6, 16);
  b.selectedId = blade.id;
  b.mode = 'attack';
  b.forecastFor = warden.id;
  b.hover = { x: 6, y: 3 };
  b.floaters.push({ x: 7, y: 5, text: 'CRIT 12', color: '#ffd34d', t: 0.4 });
  state.log.unshift('Odo skyhooks the Brute into cleave range');
  refreshIntents(state);
}

function upgrade(state) {
  const b = startBattle(state, 0);
  state.stats = { kills: 6, shots: 14, hits: 11, turns: 4 };
  place(b, 'blade', 4, 3, 22);
  for (const e of b.units) if (e.side === 'enemy') { e.alive = false; e.hp = 0; }
  state.screen = 'upgrade';
  state.upgradeChoices = [RELICS[0], RELICS[4], RELICS[1]];
  b.phase = 'won';
}

export function stageShot(state, name) {
  if (name === 'cover') cover(state);
  else if (name === 'ability') ability(state);
  else if (name === 'boss') boss(state);
  else if (name === 'upgrade') upgrade(state);
  else if (name === 'title') state.screen = 'title';
}
