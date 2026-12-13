// input.js — mouse/touch + keyboard command layer over the rules core.

import {
  startBattle, newCampaign, byId, unitAt, players, moveTiles, attackTiles,
  abilityTargets, doAttack, doAbility, moveUnit, endPlayerTurn, applyRelic, dist,
} from './world.js';
import { L, BUTTONS, upgradeCard, W, H } from './render.js';
import { sfx } from './audio.js';

const inRect = (x, y, r, dy = 0) => x >= r.x && x <= r.x + r.w && y >= r.y + dy && y <= r.y + dy + r.h;

export function attachInput(canvas, state, restart) {
  function toGame(ev) {
    const rect = canvas.getBoundingClientRect();
    const cx = (ev.touches ? ev.touches[0].clientX : ev.clientX);
    const cy = (ev.touches ? ev.touches[0].clientY : ev.clientY);
    return [(cx - rect.left) * (W / rect.width), (cy - rect.top) * (H / rect.height)];
  }
  function tileAtPoint(x, y) {
    const gx = Math.floor((x - L.boardX) / L.tile);
    const gy = Math.floor((y - L.boardY) / L.tile);
    return gx >= 0 && gy >= 0 && gx < 10 && gy < 8 ? { x: gx, y: gy } : null;
  }

  function selectNext() {
    const b = state.battle;
    const ready = players(b).filter((p) => !p.acted);
    if (!ready.length) return;
    const idx = ready.findIndex((p) => p.id === b.selectedId);
    const next = ready[(idx + 1) % ready.length];
    b.selectedId = next.id;
    b.mode = next.moved ? 'attack' : 'move';
    b.forecastFor = null;
  }

  function afterAction() {
    const b = state.battle;
    if (!b) return;
    b.forecastFor = null;
    if (state.screen === 'upgrade') sfx.win();
    if (state.screen === 'victory') sfx.win();
    if (state.screen === 'defeat') sfx.lose();
    const sel = byId(b, b.selectedId);
    if (sel && sel.acted && b.phase === 'player') selectNext();
    else if (sel && sel.moved && b.mode === 'move') b.mode = 'attack';
  }

  function endTurn() {
    const b = state.battle;
    if (!b || b.phase !== 'player') return;
    sfx.turn();
    endPlayerTurn(state);
    if (state.screen === 'victory' || state.screen === 'upgrade') sfx.win();
    if (state.screen === 'defeat') sfx.lose();
  }

  function click(x, y) {
    if (state.screen === 'title') {
      if (inRect(x, y, BUTTONS.start)) { sfx.turn(); startBattle(state, 0); }
      return;
    }
    if (state.screen === 'upgrade') {
      state.upgradeChoices.forEach((r, i) => {
        if (inRect(x, y, upgradeCard(i))) { sfx.heal(); applyRelic(state, r); }
      });
      return;
    }
    if (state.screen === 'victory' || state.screen === 'defeat') {
      const r = { ...BUTTONS.start, y: 470 };
      if (inRect(x, y, r)) restart();
      return;
    }
    const b = state.battle;
    if (!b || b.phase !== 'player') return;
    const sel = byId(b, b.selectedId);

    if (inRect(x, y, BUTTONS.end, 14)) return endTurn();
    if (inRect(x, y, BUTTONS.move, 14) && sel && !sel.moved && !sel.acted) { b.mode = 'move'; sfx.select(); return; }
    if (inRect(x, y, BUTTONS.attack, 14) && sel && !sel.acted) { b.mode = 'attack'; sfx.select(); return; }
    if (inRect(x, y, BUTTONS.ability, 14) && sel && !sel.acted && sel.cd === 0) { b.mode = 'ability'; sfx.select(); return; }

    // roster rows in the panel select heroes
    if (x >= L.panelX && y >= 156 && y < 156 + 5 * 42) {
      const i = Math.floor((y - 156) / 42);
      const hero = b.units.filter((u) => u.side === 'player')[i];
      if (hero && hero.alive) {
        b.selectedId = hero.id;
        b.mode = hero.acted ? 'move' : hero.moved ? 'attack' : 'move';
        b.forecastFor = null;
        sfx.select();
      }
      return;
    }

    const t = tileAtPoint(x, y);
    if (!t) return;
    const clicked = unitAt(b, t.x, t.y);

    if (clicked && clicked.side === 'player' && b.mode !== 'ability') {
      b.selectedId = clicked.id;
      b.mode = clicked.acted ? 'move' : clicked.moved ? 'attack' : 'move';
      b.forecastFor = null;
      sfx.select();
      return;
    }
    if (!sel || sel.acted) return;

    if (b.mode === 'move' && !sel.moved) {
      if (moveTiles(b, sel).has(`${t.x},${t.y}`)) {
        moveUnit(state, sel, t.x, t.y);
        sfx.move();
        b.mode = 'attack';
      }
      return;
    }
    if (b.mode === 'attack' && clicked && clicked.side === 'enemy') {
      const inRange = attackTiles(b, sel).some(([ax, ay]) => ax === t.x && ay === t.y);
      if (inRange) {
        sfx.swing();
        const res = doAttack(state, sel, clicked);
        if (res.crit) sfx.crit(); else if (res.hit) sfx.hit(); else sfx.miss();
        if (!clicked.alive) sfx.down();
        afterAction();
      }
      return;
    }
    if (b.mode === 'ability' && clicked) {
      const targets = abilityTargets(b, sel);
      if (targets.some((u) => u.id === clicked.id)) {
        if (sel.key === 'storm') sfx.zap();
        else if (sel.key === 'tide') sfx.heal();
        else sfx.swing();
        doAbility(state, sel, clicked);
        afterAction();
      }
      return;
    }
    if (b.mode === 'ability' && sel.key === 'blade') {
      // cleave needs no single target: clicking self fires it
      if (t.x === sel.x && t.y === sel.y && abilityTargets(b, sel).length) {
        sfx.swing();
        doAbility(state, sel, abilityTargets(b, sel)[0]);
        afterAction();
      }
    }
  }

  canvas.addEventListener('pointermove', (ev) => {
    const [x, y] = toGame(ev);
    const b = state.battle;
    if (!b || state.screen !== 'battle') return;
    b.hover = tileAtPoint(x, y);
    const sel = byId(b, b.selectedId);
    if (b.hover && sel && (b.mode === 'attack' || b.mode === 'ability')) {
      const u = unitAt(b, b.hover.x, b.hover.y);
      if (u && u.side === 'enemy' && dist(sel, u) <= 6) b.forecastFor = u.id;
      else if (b.mode === 'attack') b.forecastFor = null;
    }
  });
  canvas.addEventListener('pointerdown', (ev) => {
    ev.preventDefault();
    const [x, y] = toGame(ev);
    click(x, y);
  });

  window.addEventListener('keydown', (ev) => {
    const k = ev.key.toLowerCase();
    if (state.screen === 'title' && (k === 'enter' || k === ' ')) { startBattle(state, 0); return; }
    if (state.screen === 'upgrade' && ['1', '2', '3'].includes(k)) {
      applyRelic(state, state.upgradeChoices[Number(k) - 1]);
      return;
    }
    if ((state.screen === 'victory' || state.screen === 'defeat') && k === 'enter') { restart(); return; }
    const b = state.battle;
    if (!b || state.screen !== 'battle' || b.phase !== 'player') return;
    const sel = byId(b, b.selectedId);
    if (k === ' ' || k === 'enter') { ev.preventDefault(); endTurn(); }
    else if (k === 'tab') { ev.preventDefault(); selectNext(); }
    else if (k === 'm' && sel && !sel.moved) b.mode = 'move';
    else if (k === 'a' && sel && !sel.acted) b.mode = 'attack';
    else if (k === 'q' && sel && !sel.acted && sel.cd === 0) b.mode = 'ability';
    else if (k === 'escape') { b.mode = 'move'; b.forecastFor = null; }
    else if (['1', '2', '3', '4', '5'].includes(k)) {
      const hero = b.units.filter((u) => u.side === 'player')[Number(k) - 1];
      if (hero && hero.alive) {
        b.selectedId = hero.id;
        b.mode = hero.moved ? 'attack' : 'move';
        b.forecastFor = null;
      }
    }
  });

  return { click };
}
