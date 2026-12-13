// sim-test.mjs — headless balance proof. A greedy bot commander plays
// full campaigns through the exact rules the player uses (world.js):
// abilities when they pay, move to the best forecast tile, focus fire,
// then end turn into the telegraphed enemy phase.
// Run: node sim-test.mjs [campaigns]

import {
  newCampaign, startBattle, players, enemies, moveTiles, forecast,
  doAttack, doAbility, abilityTargets, chainTargets, moveUnit,
  endPlayerTurn, applyRelic, tileAt, dist,
} from './game/src/world.js';

function bestAttackFrom(b, hero, x, y) {
  const ghost = { ...hero, x, y };
  let best = null;
  for (const e of enemies(b)) {
    const d = Math.abs(x - e.x) + Math.abs(y - e.y);
    const rMax = hero.rMax + (tileAt(b, x, y) === 'P' ? 1 : 0);
    if (d < hero.rMin || d > rMax) continue;
    const f = forecast(b, ghost, e);
    const score = (f.lethal ? 500 : 0) + (e.boss ? 160 : 0) + (e.key === 'shaman' ? 40 : 0) + f.dmg * f.hit / 10 - e.hp
      - (f.counter ? f.counter.dmg * 2 : 0);
    if (!best || score > best.score) best = { target: e, score };
  }
  return best;
}

function botHeroTurn(state, hero) {
  const b = state.battle;
  if (!hero.alive || hero.acted) return;
  // abilities that clearly pay off
  const targets = abilityTargets(b, hero);
  if (targets.length) {
    if (hero.key === 'storm') {
      const good = targets.find((t) => chainTargets(b, t).length >= 2);
      if (good) return doAbility(state, hero, good);
    } else if (hero.key === 'blade' && targets.length >= 2) {
      return doAbility(state, hero, targets[0]);
    } else if (hero.key === 'tide') {
      const wounded = targets.filter((a) => a.hp < a.maxhp * 0.6)
        .sort((a, c) => a.hp / a.maxhp - c.hp / c.maxhp)[0];
      if (wounded) return doAbility(state, hero, wounded);
    } else if (hero.key === 'bow') {
      const big = targets.find((t) => t.boss || t.key === 'brute');
      if (big) return doAbility(state, hero, big);
    }
  }
  // move to the tile with the best shot (or closest approach), favor cover
  const spots = [[hero.x, hero.y], ...[...moveTiles(b, hero).keys()].map((k) => k.split(',').map(Number))];
  let bestSpot = null, bestScore = -Infinity, bestShot = null;
  for (const [x, y] of spots) {
    const shot = bestAttackFrom(b, hero, x, y);
    const nearest = Math.min(...enemies(b).map((e) => Math.abs(x - e.x) + Math.abs(y - e.y)), 99);
    let score = shot ? 100 + shot.score : -nearest * 6;
    if (tileAt(b, x, y) === 'C') score += 8;
    if (tileAt(b, x, y) === 'P') score += 6;
    if (tileAt(b, x, y) === 'S' && hero.hp < hero.maxhp) score += 10;
    if (b.map.objective === 'hold' && tileAt(b, x, y) === 'S') score += 40;
    // don't end the move standing in a telegraphed lethal
    for (const e of enemies(b)) {
      if (e.intent?.kind === 'attack' && e.intent.targetId === hero.id && e.intent.dmg >= hero.hp) score -= 30;
    }
    if (score > bestScore) { bestScore = score; bestSpot = [x, y]; bestShot = shot; }
  }
  if (bestSpot && (bestSpot[0] !== hero.x || bestSpot[1] !== hero.y)) {
    moveUnit(state, hero, bestSpot[0], bestSpot[1]);
  }
  const shot = bestAttackFrom(b, hero, hero.x, hero.y);
  if (shot && shot.target.alive) doAttack(state, hero, shot.target);
  else hero.acted = true;
}

function playCampaign(seed) {
  const state = newCampaign(seed);
  startBattle(state, 0);
  const mapResults = [];
  let guard = 0;
  while (state.screen !== 'victory' && state.screen !== 'defeat' && guard++ < 400) {
    if (state.screen === 'upgrade') {
      mapResults.push('won');
      applyRelic(state, state.upgradeChoices[0]);
      continue;
    }
    const b = state.battle;
    if (b.turn > 40) { mapResults.push('timeout'); return { result: 'timeout', mapResults, state }; }
    for (const hero of players(b)) {
      if (state.screen !== 'battle') break;
      botHeroTurn(state, hero);
    }
    if (state.screen === 'battle') endPlayerTurn(state);
  }
  if (state.screen === 'victory') mapResults.push('won');
  if (state.screen === 'defeat') mapResults.push('lost');
  return { result: state.screen, mapResults, state };
}

const N = Number(process.argv[2] || 200);
let wins = 0, losses = 0, timeouts = 0;
const mapWins = [0, 0, 0], mapPlays = [0, 0, 0];
let totalKills = 0, totalTurns = 0;
for (let i = 0; i < N; i++) {
  const { result, mapResults, state } = playCampaign(`sim-${i}`);
  if (result === 'victory') wins++;
  else if (result === 'defeat') losses++;
  else timeouts++;
  mapResults.forEach((r, m) => { mapPlays[m]++; if (r === 'won') mapWins[m]++; });
  totalKills += state.stats.kills;
  totalTurns += state.stats.turns;
}
console.log(`campaigns: ${N}`);
console.log(`victory ${wins} (${(100 * wins / N).toFixed(1)}%) · defeat ${losses} · timeout ${timeouts}`);
mapWins.forEach((w, m) => console.log(`map ${m + 1}: won ${w}/${mapPlays[m]} (${mapPlays[m] ? (100 * w / mapPlays[m]).toFixed(1) : 0}%)`));
console.log(`avg kills ${(totalKills / N).toFixed(1)} · avg turns ${(totalTurns / N).toFixed(1)}`);
