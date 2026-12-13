// main.js — boot, canvas fit, frame loop, effect decay.

import { newCampaign } from './world.js';
import { render, W, H } from './render.js';
import { attachInput } from './input.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = W;
canvas.height = H;

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
let state = newCampaign(shot ? `shot-${shot}` : undefined);
if (shot) stageShot(state, shot);

function restart() {
  const fresh = newCampaign();
  Object.assign(state, fresh);
}
attachInput(canvas, state, restart);

function fit() {
  const scale = Math.min(innerWidth / W, innerHeight / H);
  canvas.style.width = `${Math.floor(W * scale)}px`;
  canvas.style.height = `${Math.floor(H * scale)}px`;
}
addEventListener('resize', fit);
fit();

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  state.t += dt;
  const b = state.battle;
  if (b) {
    for (const f of b.floaters) f.t += dt;
    b.floaters = b.floaters.filter((f) => f.t < 1.5);
    for (const beam of b.beams) beam.t += dt * (shot ? 0.12 : 1);
    b.beams = b.beams.filter((beam) => beam.t < 0.7);
    for (const u of b.units) if (u.flash > 0) u.flash = Math.max(0, u.flash - dt * 3);
  }
  render(ctx, state);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
