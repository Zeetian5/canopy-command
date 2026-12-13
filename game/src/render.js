// render.js — the whole frame: banner, turn-order rail, battlefield,
// overlays, dense command panel, forecast card and campaign screens.

import {
  COLS, ROWS, TERRAIN, MAPS, tileAt, unitAt, byId, players, enemies,
  moveTiles, attackTiles, abilityTargets, forecast, turnOrder, dist,
} from './world.js';
import { INK, CREAM, GOLD, rr, plate, text, drawSky, drawTile, drawUnit, hpBar } from './art.js';

export const W = 1280, H = 800;
export const L = {
  boardX: 18, boardY: 116, tile: 72,
  panelX: 752, panelW: 510,
};
L.boardW = COLS * L.tile; L.boardH = ROWS * L.tile;
export const tileCenter = (x, y) => [L.boardX + x * L.tile + L.tile / 2, L.boardY + y * L.tile + L.tile / 2];

export const BUTTONS = {
  move: { x: 30, y: 716, w: 104, h: 52, label: 'MOVE' },
  attack: { x: 142, y: 716, w: 118, h: 52, label: 'ATTACK' },
  ability: { x: 268, y: 716, w: 196, h: 52, label: 'ABILITY' },
  end: { x: 576, y: 716, w: 150, h: 52, label: 'END TURN ▸' },
  start: { x: 490, y: 648, w: 300, h: 64, label: '▶  TAKE COMMAND' },
};
export const upgradeCard = (i) => ({ x: 150 + i * 340, y: 330, w: 300, h: 240 });

function banner(ctx, state) {
  ctx.fillStyle = '#0f5e4d';
  ctx.fillRect(0, 0, W, 66);
  ctx.fillStyle = GOLD; ctx.fillRect(0, 66, W, 4);
  // pennant strings
  for (let i = 0; i < 16; i++) {
    const x = 24 + i * 80, sway = Math.sin(state.t * 2 + i) * 2;
    ctx.fillStyle = ['#e4572e', '#ffd34d', '#37c8d9', '#ff8fab'][i % 4];
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + 26, 0); ctx.lineTo(x + 13, 17 + sway); ctx.closePath(); ctx.fill();
  }
  text(ctx, 'CANOPY COMMAND', 640, 30, 37, CREAM, 'center', 900);
  text(ctx, 'SENTINELS OF THE SKYHARBOR', 640, 55, 14.5, '#ffd34d', 'center', 800);
  const b = state.battle;
  if (b) {
    text(ctx, `MAP ${b.mapIndex + 1}/3 · ${b.map.name.toUpperCase()}`, 26, 26, 16, CREAM, 'left', 800);
    text(ctx, `TURN ${b.turn} · ${b.phase === 'player' ? 'YOUR MOVE' : b.phase.toUpperCase()}`, 26, 49, 14, '#a8ffe9', 'left', 700);
    text(ctx, `FOES LEFT ${enemies(b).length}`, 1254, 26, 16, '#ffb3a7', 'right', 800);
    text(ctx, `KILLS ${state.stats.kills} · ACCURACY ${state.stats.shots ? Math.round(100 * state.stats.hits / state.stats.shots) : 100}%`, 1254, 49, 14, CREAM, 'right', 700);
  }
}

function rail(ctx, state) {
  const b = state.battle;
  text(ctx, 'TURN ORDER', L.boardX + 2, 90, 13, INK, 'left', 900);
  const order = turnOrder(b);
  order.slice(0, 12).forEach((u, i) => {
    const x = L.boardX + 88 + i * 52, y = 76;
    const active = u.id === b.selectedId && b.phase === 'player';
    plate(ctx, x, y, 47, 32, active ? '#ffd34d' : u.side === 'player' ? '#e6f7e9' : '#ffe3de');
    ctx.fillStyle = u.color;
    ctx.beginPath(); ctx.arc(x + 13, y + 13, 8, 0, 6.29); ctx.fill();
    text(ctx, u.glyph[0], x + 13, y + 13.5, 9, '#fff', 'center', 900);
    text(ctx, String(u.init), x + 33, y + 12, 13, INK, 'center', 900);
    hpBar(ctx, x + 6, y + 23, 36, u.hp / u.maxhp, u.side === 'player' ? '#35c46e' : '#e4572e');
    if (u.side === 'player' && u.acted) text(ctx, '✓', x + 41, y + 6, 12, '#1e7d46', 'center', 900);
  });
}

function board(ctx, state) {
  const b = state.battle;
  // platform shadow + frame
  ctx.fillStyle = 'rgba(10,50,40,.35)';
  rr(ctx, L.boardX - 6, L.boardY + 8, L.boardW + 12, L.boardH + 12, 16); ctx.fill();
  ctx.fillStyle = '#6e451c';
  rr(ctx, L.boardX - 8, L.boardY - 8, L.boardW + 16, L.boardH + 16, 16); ctx.fill();
  ctx.fillStyle = '#8a5a2b';
  rr(ctx, L.boardX - 4, L.boardY - 4, L.boardW + 8, L.boardH + 8, 13); ctx.fill();

  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
    drawTile(ctx, tileAt(b, x, y), L.boardX + x * L.tile, L.boardY + y * L.tile, L.tile, x, y, state.t);
  }

  const sel = byId(b, b.selectedId);
  // intent lines (faint, under units)
  ctx.save();
  ctx.setLineDash([5, 6]);
  for (const e of enemies(b)) {
    if (!e.intent || e.intent.kind !== 'attack') continue;
    const t = byId(b, e.intent.targetId);
    if (!t || !t.alive) continue;
    const [x1, y1] = tileCenter(e.x, e.y), [x2, y2] = tileCenter(t.x, t.y);
    ctx.strokeStyle = 'rgba(217,59,59,.4)'; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
  }
  ctx.restore();

  // overlays for the selected hero
  if (sel && sel.alive && b.phase === 'player' && !sel.acted) {
    if (b.mode === 'move' && !sel.moved) {
      for (const key of moveTiles(b, sel).keys()) {
        const [x, y] = key.split(',').map(Number);
        ctx.fillStyle = 'rgba(40,170,255,.48)';
        rr(ctx, L.boardX + x * L.tile + 4, L.boardY + y * L.tile + 4, L.tile - 8, L.tile - 8, 9); ctx.fill();
        ctx.strokeStyle = 'rgba(20,90,200,.75)'; ctx.lineWidth = 2; ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,.9)';
        ctx.beginPath(); ctx.arc(...tileCenter(x, y), 4, 0, 6.29); ctx.fill();
      }
      // weapon range outline rides along so move + range read together
      ctx.strokeStyle = 'rgba(220,50,35,.55)'; ctx.lineWidth = 2;
      ctx.setLineDash([6, 5]);
      for (const [x, y] of attackTiles(b, sel)) {
        rr(ctx, L.boardX + x * L.tile + 7, L.boardY + y * L.tile + 7, L.tile - 14, L.tile - 14, 8);
        ctx.stroke();
      }
      ctx.setLineDash([]);
    }
    if (b.mode === 'attack' || b.mode === 'ability') {
      const tiles = b.mode === 'attack' ? attackTiles(b, sel)
        : abilityTargets(b, sel).map((u) => [u.x, u.y]);
      for (const [x, y] of tiles) {
        ctx.fillStyle = b.mode === 'attack' ? 'rgba(255,70,50,.30)' : 'rgba(150,90,255,.34)';
        rr(ctx, L.boardX + x * L.tile + 4, L.boardY + y * L.tile + 4, L.tile - 8, L.tile - 8, 9); ctx.fill();
        ctx.strokeStyle = b.mode === 'attack' ? 'rgba(200,30,20,.8)' : 'rgba(110,60,220,.85)';
        ctx.lineWidth = 2; ctx.stroke();
      }
    }
  }
  if (b.hover) {
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
    rr(ctx, L.boardX + b.hover.x * L.tile + 3, L.boardY + b.hover.y * L.tile + 3, L.tile - 6, L.tile - 6, 9); ctx.stroke();
  }

  // beams
  for (const beam of b.beams) {
    const [x1, y1] = tileCenter(beam.x1, beam.y1), [x2, y2] = tileCenter(beam.x2, beam.y2);
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - beam.t * 1.6);
    ctx.strokeStyle = beam.color; ctx.lineWidth = 4.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x1, y1 - 14);
    const mx = (x1 + x2) / 2 + (beam.t * 37 % 13) - 6, my = (y1 + y2) / 2 - 26;
    ctx.lineTo(mx, my); ctx.lineTo(x2, y2 - 14); ctx.stroke();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 1.8; ctx.stroke();
    ctx.restore();
  }

  // units sorted by row for overlap sanity
  const sorted = [...b.units].filter((u) => u.alive).sort((a, c) => a.y - c.y);
  for (const u of sorted) {
    const [cx, cy] = tileCenter(u.x, u.y);
    if (u.id === b.selectedId && b.phase === 'player') {
      ctx.strokeStyle = '#ffd34d'; ctx.lineWidth = 3.6;
      ctx.beginPath(); ctx.ellipse(cx, cy + 25, 27, 9, 0, 0, 6.29); ctx.stroke();
      ctx.fillStyle = '#ffd34d';
      const bounce = Math.sin(state.t * 4) * 3;
      ctx.beginPath(); ctx.moveTo(cx - 8, cy - 58 + bounce); ctx.lineTo(cx + 8, cy - 58 + bounce);
      ctx.lineTo(cx, cy - 47 + bounce); ctx.closePath(); ctx.fill();
    }
    drawUnit(ctx, u, cx, cy + 4, state.t, { dim: u.side === 'player' && u.acted && b.phase === 'player' });
    // hp bar + numbers
    hpBar(ctx, cx - 24, cy + 29, 48, u.hp / u.maxhp, u.side === 'player' ? '#35c46e' : '#ff5a47');
    text(ctx, `${u.hp}`, cx, cy + 32.5, 10.5, '#fff', 'center', 900);
    if (u.shield > 0) text(ctx, `⛨${u.shield}`, cx + 30, cy + 32, 11, '#37c8d9', 'left', 900);
    if (u.slow > 0) text(ctx, 'PINNED', cx, cy - 44, 10, '#ffe9a8', 'center', 900);
    // intent badge
    if (u.side === 'enemy' && u.intent && b.phase === 'player') {
      const label = u.intent.kind === 'attack' ? `⚔ ${u.intent.dmg}`
        : u.intent.kind === 'heal' ? '✚ heal' : '➤ move';
      ctx.font = '800 12px "Trebuchet MS", sans-serif';
      const w = ctx.measureText(label).width + 14;
      plate(ctx, cx - w / 2, cy - 62, w, 19, u.intent.kind === 'attack' ? '#d93b3b' : '#7b4fd0', '#5e1018');
      text(ctx, label, cx, cy - 52, 12, '#fff', 'center', 800);
    }
    if (u.boss) text(ctx, '★ BOSS ★', cx, cy - 74, 12.5, '#7d1420', 'center', 900);
  }

  // floaters
  for (const f of b.floaters) {
    const [cx, cy] = tileCenter(f.x, f.y);
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - f.t / 1.5);
    ctx.font = '900 19px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(15,40,32,.85)';
    const yy = cy - 34 - f.t * 34;
    ctx.strokeText(f.text, cx, yy);
    ctx.fillStyle = f.color; ctx.fillText(f.text, cx, yy);
    ctx.restore();
  }
}

function forecastCard(ctx, state) {
  const b = state.battle;
  const sel = byId(b, b.selectedId);
  const target = b.forecastFor ? byId(b, b.forecastFor) : null;
  if (!sel || !target || !target.alive) return;
  const f = forecast(b, sel, target);
  const x = 30, y = 540, w = 330, h = 146;
  plate(ctx, x, y, w, h, '#fffdf2');
  ctx.fillStyle = sel.color; rr(ctx, x, y, w, 34, 10); ctx.fill();
  ctx.fillRect(x, y + 24, w, 10);
  text(ctx, `${sel.name}  ⚔  ${target.name}`, x + 14, y + 17, 17, '#fff', 'left', 900);
  text(ctx, f.lethal ? 'LETHAL!' : `${target.hp} HP`, x + w - 14, y + 17, 15, f.lethal ? '#ffd34d' : '#fff', 'right', 900);
  text(ctx, `HIT ${f.hit}%`, x + 14, y + 56, 21, f.hit >= 75 ? '#1e7d46' : '#c22e2e', 'left', 900);
  text(ctx, `DMG ${f.dmg}`, x + 128, y + 56, 21, INK, 'left', 900);
  text(ctx, `CRIT ${f.crit} (${f.critChance}%)`, x + 222, y + 56, 14.5, '#9a6508', 'left', 800);
  const notes = f.notes.length ? f.notes.join(' · ') : 'clean shot, no modifiers';
  text(ctx, notes, x + 14, y + 84, 14, '#4a6b5e', 'left', 700);
  if (f.counter) {
    text(ctx, `⚠ Counter: ${f.counter.dmg} dmg back at ${f.counter.hit}%`, x + 14, y + 110, 14.5, '#c22e2e', 'left', 800);
  } else {
    text(ctx, target.hp - f.dmg <= 0 ? '✓ No counter — target falls' : '✓ No counter — out of their range', x + 14, y + 110, 14.5, '#1e7d46', 'left', 800);
  }
  text(ctx, b.mode === 'ability' ? 'Click to unleash ability' : 'Click foe to strike · ESC cancel', x + 14, y + 132, 12.5, '#7a8b82', 'left', 700);
}

function panel(ctx, state) {
  const b = state.battle;
  const px = L.panelX, pw = L.panelW;
  // objective
  plate(ctx, px, 76, pw, 52, '#0f5e4d', '#083c31');
  text(ctx, '🎯 OBJECTIVE', px + 16, 92, 13, '#ffd34d', 'left', 900);
  const obj = b.map.objective === 'hold'
    ? `Hold the shrine — ${b.holdLeft} turn${b.holdLeft === 1 ? '' : 's'} left (or rout them)`
    : b.map.objectiveText;
  text(ctx, obj, px + 16, 113, 16.5, CREAM, 'left', 800);
  if (b.message && b.message !== b.map.objectiveText) {
    text(ctx, b.message, px + pw - 14, 92, 12.5, '#a8ffe9', 'right', 700);
  }

  // squad roster
  let y = 136;
  text(ctx, 'YOUR SENTINELS — click to select', px + 4, y + 8, 13.5, INK, 'left', 900);
  y += 20;
  for (const u of b.units.filter((u) => u.side === 'player')) {
    const sel = u.id === b.selectedId;
    plate(ctx, px, y, pw, 40, !u.alive ? '#d8d2c4' : sel ? '#fff3c4' : CREAM, sel ? GOLD : INK);
    ctx.fillStyle = u.color;
    ctx.beginPath(); ctx.arc(px + 22, y + 20, 14, 0, 6.29); ctx.fill();
    text(ctx, u.glyph, px + 22, y + 20.5, 10.5, '#fff', 'center', 900);
    text(ctx, u.alive ? `${u.name} · ${u.clsName}` : `${u.name} — DOWN`, px + 44, y + 13, 15.5, INK, 'left', 800);
    hpBar(ctx, px + 44, y + 24, 190, Math.max(0, u.hp / u.maxhp), '#35c46e');
    text(ctx, `${Math.max(0, u.hp)}/${u.maxhp}`, px + 242, y + 27.5, 12.5, INK, 'left', 800);
    if (u.shield > 0) text(ctx, `⛨${u.shield}`, px + 292, y + 27.5, 12.5, '#0a7d8a', 'left', 900);
    text(ctx, `MOV ${u.move} · RNG ${u.rMin}-${u.rMax} · DMG ${u.dmg}`, px + 330, y + 13, 12.5, '#4a6b5e', 'left', 700);
    const status = !u.alive ? '' : u.acted ? '✓ done' : u.moved ? 'moved · can act' : 'ready';
    text(ctx, status, px + pw - 12, y + 27.5, 12.5, u.acted ? '#1e7d46' : '#9a6508', 'right', 800);
    if (u.ability) {
      text(ctx, u.cd > 0 ? `${u.ability} (${u.cd})` : `ϟ ${u.ability}`, px + 330, y + 27.5, 12, u.cd > 0 ? '#98a39c' : '#7b4fd0', 'left', 800);
    }
    y += 42;
  }

  // selected unit card
  const sel = byId(b, b.selectedId);
  y += 4;
  if (sel) {
    plate(ctx, px, y, pw, 92, '#eafff2');
    ctx.fillStyle = sel.color; rr(ctx, px, y, 10, 92, 5); ctx.fill();
    text(ctx, `${sel.name} the ${sel.clsName}`, px + 22, y + 18, 18, INK, 'left', 900);
    text(ctx, `${sel.weapon} · hit ${sel.hit}% · init ${sel.init}`, px + 22, y + 40, 13.5, '#4a6b5e', 'left', 700);
    const tile = TERRAIN[tileAt(b, sel.x, sel.y)];
    text(ctx, `Standing: ${tile.name} (${tile.note})`, px + 22, y + 60, 13.5, '#4a6b5e', 'left', 700);
    text(ctx, `ϟ ${sel.ability}${sel.cd > 0 ? ` — ready in ${sel.cd}` : ' — READY'}: ${sel.abilityNote}`,
      px + 22, y + 80, 13.5, sel.cd > 0 ? '#98a39c' : '#5b34a8', 'left', 800);
  }
  y += 100;

  // enemy intents
  text(ctx, '⚠ ENEMY INTENTS — what they will do', px + 4, y + 8, 13.5, '#a81f2d', 'left', 900);
  y += 20;
  for (const e of enemies(b).slice(0, 7)) {
    plate(ctx, px, y, pw, 23, '#fff0ec', '#d9a08f');
    ctx.fillStyle = e.color;
    ctx.beginPath(); ctx.arc(px + 14, y + 11.5, 7.5, 0, 6.29); ctx.fill();
    text(ctx, e.glyph[0], px + 14, y + 12, 8.5, '#fff', 'center', 900);
    const t = e.intent ? byId(b, e.intent.targetId) : null;
    const line = !e.intent ? `${e.clsName} waits`
      : e.intent.kind === 'attack' ? `${e.clsName} ⚔ ${t ? t.name : '?'} for ${e.intent.dmg} (${e.intent.hit}%)`
      : e.intent.kind === 'heal' ? `${e.clsName} ✚ heals ${t ? t.clsName : 'ally'}`
      : `${e.clsName} ➤ advances on ${t ? t.name : 'you'}`;
    text(ctx, line, px + 28, y + 12, 13.5, INK, 'left', 700);
    text(ctx, `${e.hp}/${e.maxhp} HP`, px + pw - 12, y + 12, 12.5, '#a81f2d', 'right', 800);
    y += 24;
  }

  // terrain legend + relics
  y += 4;
  plate(ctx, px, y, pw, 54, CREAM);
  const legend = [['C', 'Cover -25 hit'], ['P', 'Perch +range'], ['V', 'Vines slow'], ['S', 'Shrine heal']];
  legend.forEach(([k, label], i) => {
    const lx = px + 14 + (i % 2) * 250, ly = y + 16 + Math.floor(i / 2) * 26;
    drawTile(ctx, k, lx, ly - 11, 22, i, 0, state.t);
    text(ctx, label, lx + 28, ly, 13.5, INK, 'left', 700);
  });
  y += 56;
  text(ctx, 'RELICS', px + 4, y + 8, 13, INK, 'left', 900);
  if (!state.relics.length) text(ctx, 'win a map to claim one', px + 74, y + 8, 13, '#7a8b82', 'left', 700);
  state.relics.forEach((r, i) => {
    const rx = px + 74 + i * 150;
    plate(ctx, rx, y - 4, 142, 26, '#fff3c4', GOLD);
    text(ctx, `${r.icon} ${r.name}`, rx + 71, y + 9, 12, INK, 'center', 800);
  });
}

function bottomBar(ctx, state) {
  const b = state.battle;
  plate(ctx, 18, 704, L.boardW, 84, 'rgba(255,246,224,.96)');
  const sel = byId(b, b.selectedId);
  const hints = {
    move: sel && !sel.moved ? 'Blue tiles: move range · red dashes: weapon range.'
      : 'Moved already — ATTACK, ability, or another hero.',
    attack: 'Red tiles: weapon range. Hover a foe, click to strike.',
    ability: sel ? `${sel.ability}: click a highlighted target.` : '',
  };
  text(ctx, b.phase === 'player' ? (hints[b.mode] || '') : 'Enemy phase…', 30, 724, 14.5, '#4a6b5e', 'left', 700);
  const btn = (r, label, active, disabled) => {
    plate(ctx, r.x, r.y + 14, r.w, r.h - 12, disabled ? '#d8d2c4' : active ? '#ffd34d' : '#e6f7e9', disabled ? '#98a39c' : INK);
    text(ctx, label, r.x + r.w / 2, r.y + 34, 15, disabled ? '#7a8b82' : INK, 'center', 900);
  };
  btn(BUTTONS.move, '👣 MOVE', b.mode === 'move', !sel || sel.moved || sel.acted);
  btn(BUTTONS.attack, '⚔ ATTACK', b.mode === 'attack', !sel || sel.acted);
  btn(BUTTONS.ability, sel ? `ϟ ${sel.ability.toUpperCase()}${sel.cd > 0 ? ` (${sel.cd})` : ''}` : 'ϟ ABILITY',
    b.mode === 'ability', !sel || sel.acted || sel.cd > 0);
  const endR = BUTTONS.end;
  plate(ctx, endR.x, endR.y + 14, endR.w, endR.h - 12, '#e4572e', '#8f2f14');
  text(ctx, 'END TURN ▸', endR.x + endR.w / 2, endR.y + 34, 16.5, '#fff', 'center', 900);
  const last = state.log[0];
  if (last) text(ctx, last, 738, 724, 13, '#7a8b82', 'right', 700);
}

function campaignNodes(ctx, state, cx, cy) {
  MAPS.forEach((m, i) => {
    const x = cx + (i - 1) * 270;
    const done = i < state.mapIndex || state.screen === 'victory' || (state.screen === 'upgrade' && i === state.mapIndex);
    const current = i === state.mapIndex && state.screen !== 'victory';
    ctx.strokeStyle = 'rgba(23,58,46,.5)'; ctx.lineWidth = 3; ctx.setLineDash([7, 7]);
    if (i < 2) { ctx.beginPath(); ctx.moveTo(x + 34, cy); ctx.lineTo(x + 270 - 34, cy); ctx.stroke(); }
    ctx.setLineDash([]);
    ctx.fillStyle = done ? '#35c46e' : current ? GOLD : '#cfe8d8';
    ctx.beginPath(); ctx.arc(x, cy, 30, 0, 6.29); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = 3; ctx.stroke();
    text(ctx, done ? '✓' : String(i + 1), x, cy + 1, 22, done || current ? '#fff' : INK, 'center', 900);
    text(ctx, m.name, x, cy + 48, 15.5, INK, 'center', 800);
  });
}

function titleScreen(ctx, state) {
  drawSky(ctx, W, H, 'day', state.t);
  banner(ctx, state);
  plate(ctx, 240, 104, 800, 118, 'rgba(255,246,224,.95)');
  text(ctx, 'Five sentinels. Three skyharbor maps. One very rude Warden.', 640, 138, 21, INK, 'center', 800);
  text(ctx, 'Move on blue, strike on red, read every enemy intent before you commit.', 640, 168, 16.5, '#4a6b5e', 'center', 700);
  text(ctx, 'Cover, perches, vines and flanks bend every forecast — positioning is the weapon.', 640, 194, 16.5, '#4a6b5e', 'center', 700);
  // hero lineup on a plank
  ctx.fillStyle = '#8a5a2b'; rr(ctx, 300, 356, 680, 26, 10); ctx.fill();
  ctx.fillStyle = '#c98a4b'; rr(ctx, 300, 350, 680, 18, 9); ctx.fill();
  const heroes = ['blade', 'bow', 'storm', 'tide', 'grapple'];
  const names = { blade: 'Kessa', bow: 'Tilo', storm: 'Vey', tide: 'Mara', grapple: 'Odo' };
  const classes = { blade: 'Bladewarden', bow: 'Skybow', storm: 'Stormcaller', tide: 'Tidepriest', grapple: 'Grappler' };
  const colors = { blade: '#e4572e', bow: '#f2a71b', storm: '#7b4fd0', tide: '#12908a', grapple: '#3f9e2c' };
  const darks = { blade: '#8f2f14', bow: '#9a6508', storm: '#472a7d', tide: '#0a5754', grapple: '#25631a' };
  heroes.forEach((key, i) => {
    const x = 380 + i * 130;
    const fake = { key, side: 'player', color: colors[key], dark: darks[key], glyph: key[0].toUpperCase(), bob: i, flash: 0, boss: false };
    ctx.save(); ctx.translate(x, 318); ctx.scale(1.5, 1.5); ctx.translate(-x, -318);
    drawUnit(ctx, fake, x, 318, state.t);
    ctx.restore();
    plate(ctx, x - 58, 388, 116, 44, CREAM);
    text(ctx, names[key], x, 402, 15, INK, 'center', 900);
    text(ctx, classes[key], x, 420, 11.5, '#4a6b5e', 'center', 700);
  });
  campaignNodes(ctx, state, 640, 500);
  plate(ctx, 340, 562, 600, 62, 'rgba(15,94,77,.92)', '#083c31');
  text(ctx, 'Click / tap + keys 1-5 select · M move · A attack · Q ability · SPACE end turn', 640, 584, 15, CREAM, 'center', 700);
  text(ctx, 'Daily seed campaign · 3 maps · relic after every victory', 640, 606, 13.5, '#a8ffe9', 'center', 700);
  const r = BUTTONS.start;
  plate(ctx, r.x, r.y, r.w, r.h, '#e4572e', '#8f2f14');
  text(ctx, r.label, r.x + r.w / 2, r.y + r.h / 2 + 1, 22, '#fff', 'center', 900);
}

function upgradeScreen(ctx, state) {
  const b = state.battle;
  drawSky(ctx, W, H, b ? b.map.sky : 'day', state.t);
  banner(ctx, state);
  plate(ctx, 290, 96, 700, 92, 'rgba(255,246,224,.96)');
  text(ctx, '★ VICTORY — MAP CLEARED ★', 640, 126, 30, '#1e7d46', 'center', 900);
  text(ctx, 'The squad catches its breath (+10 HP). Choose one relic for the road ahead:', 640, 160, 16, '#4a6b5e', 'center', 700);
  campaignNodes(ctx, state, 640, 248);
  state.upgradeChoices.forEach((r, i) => {
    const c = upgradeCard(i);
    plate(ctx, c.x, c.y, c.w, c.h, '#fffdf2', GOLD);
    ctx.fillStyle = '#ffd34d';
    ctx.beginPath(); ctx.arc(c.x + c.w / 2, c.y + 62, 38, 0, 6.29); ctx.fill();
    ctx.strokeStyle = '#e8930c'; ctx.lineWidth = 3; ctx.stroke();
    text(ctx, r.icon, c.x + c.w / 2, c.y + 64, 36, '#8f5a08', 'center', 900);
    text(ctx, r.name, c.x + c.w / 2, c.y + 128, 21, INK, 'center', 900);
    // wrap note
    const words = r.note.split(' ');
    let line = '', ly = c.y + 158;
    for (const w of words) {
      if ((line + ' ' + w).trim().length > 26) { text(ctx, line.trim(), c.x + c.w / 2, ly, 15.5, '#4a6b5e', 'center', 700); ly += 22; line = w; }
      else line += ' ' + w;
    }
    if (line.trim()) text(ctx, line.trim(), c.x + c.w / 2, ly, 15.5, '#4a6b5e', 'center', 700);
    plate(ctx, c.x + 70, c.y + c.h - 52, c.w - 140, 38, '#1e9e57', '#17603a');
    text(ctx, `CLAIM  [${i + 1}]`, c.x + c.w / 2, c.y + c.h - 32, 15.5, '#fff', 'center', 900);
  });
  text(ctx, `Next: ${MAPS[state.mapIndex + 1].name} — ${MAPS[state.mapIndex + 1].objectiveText}`, 640, 624, 17, INK, 'center', 800);
  text(ctx, `Squad standing: ${players(b).length}/5 alive · kills ${state.stats.kills}`, 640, 652, 14.5, '#4a6b5e', 'center', 700);
}

function endScreen(ctx, state, won) {
  const b = state.battle;
  drawSky(ctx, W, H, won ? 'day' : 'sunset', state.t);
  banner(ctx, state);
  plate(ctx, 290, 150, 700, 380, 'rgba(255,246,224,.97)');
  text(ctx, won ? '🏆 SKYHARBOR SAVED!' : '💀 THE CANOPY FALLS', 640, 208, 38, won ? '#1e7d46' : '#a81f2d', 'center', 900);
  text(ctx, won ? 'The Warden topples into the clouds. The harbor bells ring again.'
    : 'The sentinels scatter into the leaves… but the harbor remembers.', 640, 248, 16.5, '#4a6b5e', 'center', 700);
  campaignNodes(ctx, state, 640, 330);
  const acc = state.stats.shots ? Math.round(100 * state.stats.hits / state.stats.shots) : 100;
  text(ctx, `Kills ${state.stats.kills} · Accuracy ${acc}% · Turns ${state.stats.turns} · Relics ${state.relics.length}`, 640, 420, 17, INK, 'center', 800);
  if (state.relics.length) {
    text(ctx, state.relics.map((r) => `${r.icon} ${r.name}`).join('   '), 640, 450, 15, '#9a6508', 'center', 800);
  }
  const r = BUTTONS.start;
  plate(ctx, r.x, 470, r.w, r.h, '#e4572e', '#8f2f14');
  text(ctx, '↻  NEW CAMPAIGN', r.x + r.w / 2, 470 + r.h / 2 + 1, 21, '#fff', 'center', 900);
  if (b) text(ctx, `Fell on map ${b.mapIndex + 1}: ${b.map.name}`, 640, 566, 14, '#7a8b82', 'center', 700);
}

export function render(ctx, state) {
  ctx.clearRect(0, 0, W, H);
  if (state.screen === 'title') return titleScreen(ctx, state);
  if (state.screen === 'upgrade') return upgradeScreen(ctx, state);
  if (state.screen === 'victory') return endScreen(ctx, state, true);
  if (state.screen === 'defeat') return endScreen(ctx, state, false);
  const b = state.battle;
  drawSky(ctx, W, H, b.map.sky, state.t);
  banner(ctx, state);
  rail(ctx, state);
  board(ctx, state);
  panel(ctx, state);
  bottomBar(ctx, state);
  forecastCard(ctx, state);
}
