// art.js — every painted shape in Canopy Command: sky, canopy, tiles,
// props and the little skyharbor fighters. Bright saturated jungle
// palette, chunky silhouettes readable at thumbnail size.

export const INK = '#173a2e';
export const CREAM = '#fff6e0';
export const GOLD = '#f2a71b';

export function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function plate(ctx, x, y, w, h, fill = CREAM, edge = INK) {
  ctx.save();
  ctx.shadowColor = 'rgba(10,40,30,.35)';
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 3;
  rr(ctx, x, y, w, h, 10);
  ctx.fillStyle = fill; ctx.fill();
  ctx.shadowOffsetY = 0;
  ctx.lineWidth = 2.5; ctx.strokeStyle = edge; ctx.stroke();
  ctx.restore();
}

export function text(ctx, str, x, y, size, color = INK, align = 'left', weight = 700) {
  ctx.font = `${weight} ${size}px "Trebuchet MS", "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

function cloud(ctx, x, y, s, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = '#ffffff';
  for (const [dx, dy, r] of [[0, 0, 26], [24, 4, 20], [-24, 5, 18], [6, -10, 18]]) {
    ctx.beginPath(); ctx.arc(x + dx * s, y + dy * s, r * s, 0, 6.29); ctx.fill();
  }
  ctx.restore();
}

function airship(ctx, x, y, s, hull) {
  ctx.save();
  ctx.translate(x, y); ctx.scale(s, s);
  ctx.fillStyle = hull;
  ctx.beginPath(); ctx.ellipse(0, 0, 46, 17, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.35)';
  ctx.beginPath(); ctx.ellipse(-8, -6, 30, 8, -0.15, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#8a5a2b';
  rr(ctx, -18, 14, 36, 12, 4); ctx.fill();
  ctx.strokeStyle = 'rgba(60,40,20,.7)'; ctx.lineWidth = 1.6;
  for (const dx of [-14, 14]) { ctx.beginPath(); ctx.moveTo(dx, 8); ctx.lineTo(dx * 0.7, 15); ctx.stroke(); }
  ctx.fillStyle = GOLD;
  ctx.beginPath(); ctx.moveTo(44, 0); ctx.lineTo(58, -12); ctx.lineTo(58, 12); ctx.closePath(); ctx.fill();
  ctx.restore();
}

export function drawSky(ctx, W, H, sky, t) {
  const g = ctx.createLinearGradient(0, 0, 0, H);
  if (sky === 'sunset') {
    g.addColorStop(0, '#ff9e5e'); g.addColorStop(0.45, '#ffcf87'); g.addColorStop(1, '#ffe9b8');
  } else {
    g.addColorStop(0, '#19b8c4'); g.addColorStop(0.5, '#7fe0d4'); g.addColorStop(1, '#d8f7c8');
  }
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // sun with rays
  const sx = sky === 'sunset' ? 1180 : 90, sy = sky === 'sunset' ? 150 : 110;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(t * 0.02);
  ctx.fillStyle = 'rgba(255,214,90,.5)';
  for (let i = 0; i < 12; i++) {
    ctx.rotate(Math.PI / 6);
    ctx.beginPath(); ctx.moveTo(38, -7); ctx.lineTo(66, 0); ctx.lineTo(38, 7); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = '#ffd34d';
  ctx.beginPath(); ctx.arc(sx, sy, 34, 0, 6.29); ctx.fill();
  ctx.strokeStyle = '#e8930c'; ctx.lineWidth = 3; ctx.stroke();
  cloud(ctx, 300 + Math.sin(t * 0.05) * 14, 60, 1.1, 0.9);
  cloud(ctx, 760, 44, 0.8, 0.8);
  cloud(ctx, 1080 + Math.cos(t * 0.04) * 12, 84, 1.2, 0.85);
  cloud(ctx, 520, 120, 0.6, 0.55);
  airship(ctx, 1050, 210 + Math.sin(t * 0.3) * 5, 0.85, sky === 'sunset' ? '#d95f43' : '#e4572e');
  airship(ctx, 180, 250 + Math.cos(t * 0.24) * 5, 0.55, '#12908a');
  // birds
  ctx.strokeStyle = 'rgba(20,60,50,.75)'; ctx.lineWidth = 2.2; ctx.lineCap = 'round';
  for (let i = 0; i < 5; i++) {
    const bx = 420 + i * 90 + Math.sin(t * 0.7 + i) * 8, by = 92 + (i % 3) * 22 + Math.cos(t * 0.9 + i) * 3;
    ctx.beginPath();
    ctx.moveTo(bx - 9, by); ctx.quadraticCurveTo(bx - 3, by - 6, bx, by);
    ctx.quadraticCurveTo(bx + 3, by - 6, bx + 9, by);
    ctx.stroke();
  }
  // distant canopy along the bottom
  for (let layer = 0; layer < 2; layer++) {
    ctx.fillStyle = layer ? '#1e7d46' : '#2fa35c';
    const base = H - 26 - layer * 30;
    for (let x = -40; x < W + 60; x += 74) {
      const r = 52 + ((x * 37 + layer * 91) % 29);
      ctx.beginPath(); ctx.arc(x + (layer * 30), base + 34, r, Math.PI, 0); ctx.fill();
    }
  }
  ctx.fillStyle = '#17603a'; ctx.fillRect(0, H - 14, W, 14);
}

export function drawTile(ctx, kind, x, y, s, gx, gy, t) {
  if (kind === ' ') {
    // open sky between platforms: cloud puffs far below
    cloud(ctx, x + s / 2, y + s * 0.62, 0.55, 0.75);
    ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x + 8, y + s - 10); ctx.lineTo(x + s - 8, y + s - 10); ctx.stroke();
    return;
  }
  const alt = (gx + gy) % 2 === 0;
  // wooden platform with a chunky rim
  ctx.fillStyle = alt ? '#c98a4b' : '#bd7f40';
  rr(ctx, x + 2, y + 2, s - 4, s - 4, 9); ctx.fill();
  ctx.strokeStyle = '#7c4d20'; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.fillStyle = alt ? '#dda35e' : '#d19854';
  rr(ctx, x + 6, y + 6, s - 12, s - 16, 7); ctx.fill();
  // plank seams + nails
  ctx.strokeStyle = 'rgba(124,77,32,.45)'; ctx.lineWidth = 1.6;
  for (let i = 1; i < 3; i++) {
    ctx.beginPath(); ctx.moveTo(x + 7, y + (s / 3) * i); ctx.lineTo(x + s - 7, y + (s / 3) * i); ctx.stroke();
  }
  ctx.fillStyle = '#6e451c';
  for (const [dx, dy] of [[11, 11], [s - 11, 11], [11, s - 13], [s - 11, s - 13]]) {
    ctx.beginPath(); ctx.arc(x + dx, y + dy, 2.2, 0, 6.29); ctx.fill();
  }
  if (kind === 'C') {
    // canopy cover: fat emerald leaf cluster
    const leaves = [[0.3, 0.34, 0.3], [0.62, 0.28, 0.34], [0.46, 0.55, 0.36], [0.74, 0.58, 0.26], [0.24, 0.66, 0.24]];
    for (const [lx, ly, lr] of leaves) {
      ctx.fillStyle = '#1e9e57';
      ctx.beginPath(); ctx.arc(x + lx * s, y + ly * s, lr * s, 0, 6.29); ctx.fill();
      ctx.fillStyle = '#35c46e';
      ctx.beginPath(); ctx.arc(x + lx * s - 4, y + ly * s - 5, lr * s * 0.62, 0, 6.29); ctx.fill();
    }
    ctx.fillStyle = '#ff8fab';
    for (const [fx, fy] of [[0.36, 0.4], [0.66, 0.5], [0.5, 0.68]]) {
      ctx.beginPath(); ctx.arc(x + fx * s, y + fy * s, 3.4, 0, 6.29); ctx.fill();
    }
  } else if (kind === 'P') {
    // high perch: raised lookout deck on posts
    ctx.fillStyle = '#8a5a2b';
    for (const dx of [12, s - 16]) ctx.fillRect(x + dx, y + 16, 5, s - 24);
    ctx.fillStyle = '#e8b06a';
    rr(ctx, x + 7, y + 7, s - 14, s - 30, 7); ctx.fill();
    ctx.strokeStyle = '#7c4d20'; ctx.lineWidth = 2.2; ctx.stroke();
    ctx.strokeStyle = 'rgba(124,77,32,.6)';
    ctx.beginPath(); ctx.moveTo(x + 7, y + 20); ctx.lineTo(x + s - 7, y + 20); ctx.stroke();
    // little pennant
    ctx.strokeStyle = '#5e3c16'; ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(x + s - 13, y + 8); ctx.lineTo(x + s - 13, y - 8); ctx.stroke();
    ctx.fillStyle = '#e4572e';
    const wave = Math.sin(t * 3 + gx) * 2;
    ctx.beginPath(); ctx.moveTo(x + s - 13, y - 8); ctx.lineTo(x + s + 3, y - 4 + wave); ctx.lineTo(x + s - 13, y); ctx.closePath(); ctx.fill();
    text(ctx, '▲', x + 16, y + 16, 13, '#7c4d20', 'center', 900);
  } else if (kind === 'V') {
    // vine tangle: curling tendrils
    ctx.strokeStyle = '#1e7d46'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const vx = x + 14 + i * (s / 3);
      ctx.beginPath();
      ctx.moveTo(vx, y + s - 8);
      ctx.bezierCurveTo(vx - 10, y + s * 0.6, vx + 12, y + s * 0.42, vx - 2, y + 12);
      ctx.stroke();
    }
    ctx.fillStyle = '#35c46e';
    for (const [lx, ly] of [[0.3, 0.3], [0.62, 0.45], [0.45, 0.7], [0.78, 0.25]]) {
      ctx.save(); ctx.translate(x + lx * s, y + ly * s); ctx.rotate(lx * 4);
      ctx.beginPath(); ctx.ellipse(0, 0, 8, 4.4, 0, 0, 6.29); ctx.fill(); ctx.restore();
    }
  } else if (kind === 'S') {
    // sun shrine: gold disc, crystals, ring
    ctx.strokeStyle = GOLD; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.arc(x + s / 2, y + s / 2, s * 0.34, 0, 6.29); ctx.stroke();
    ctx.fillStyle = '#ffd34d';
    ctx.beginPath(); ctx.arc(x + s / 2, y + s / 2, s * 0.2, 0, 6.29); ctx.fill();
    ctx.strokeStyle = '#e8930c'; ctx.lineWidth = 2.4; ctx.stroke();
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath(); ctx.arc(x + s / 2 - 4, y + s / 2 - 4, s * 0.08, 0, 6.29); ctx.fill();
    for (const [cx, cy] of [[0.16, 0.78], [0.84, 0.78], [0.16, 0.2], [0.84, 0.2]]) {
      ctx.fillStyle = '#37c8d9';
      ctx.beginPath();
      ctx.moveTo(x + cx * s, y + cy * s - 9); ctx.lineTo(x + cx * s + 5, y + cy * s + 5);
      ctx.lineTo(x + cx * s - 5, y + cy * s + 5); ctx.closePath(); ctx.fill();
    }
  }
}

// A fighter figure, ~46px tall in a 72px tile. Distinct silhouette per key.
export function drawUnit(ctx, u, cx, cy, t, opts = {}) {
  const scale = u.boss ? 1.32 : u.key === 'brute' ? 1.16 : 1;
  const bob = Math.sin(t * 2.4 + u.bob) * 1.6;
  ctx.save();
  ctx.translate(cx, cy + bob);
  ctx.scale(scale, scale);
  if (opts.dim) ctx.globalAlpha = 0.55;
  // shadow
  ctx.fillStyle = 'rgba(30,50,30,.32)';
  ctx.beginPath(); ctx.ellipse(0, 24 - bob, 17, 5.5, 0, 0, 6.29); ctx.fill();
  const C = u.color, D = u.dark;
  const skin = u.side === 'player' ? '#f2c184' : '#c98a6a';
  // legs / skirt
  if (u.key === 'tide' || u.key === 'shaman') {
    ctx.fillStyle = D;
    ctx.beginPath(); ctx.moveTo(-11, 24); ctx.lineTo(-6, 2); ctx.lineTo(6, 2); ctx.lineTo(11, 24);
    ctx.quadraticCurveTo(0, 18, -11, 24); ctx.fill();
  } else {
    ctx.fillStyle = D;
    rr(ctx, -10, 8, 8, 16, 3); ctx.fill();
    rr(ctx, 2, 8, 8, 16, 3); ctx.fill();
    ctx.fillStyle = '#4a2f16';
    rr(ctx, -11, 21, 10, 5, 2); ctx.fill();
    rr(ctx, 1, 21, 10, 5, 2); ctx.fill();
  }
  // torso
  ctx.fillStyle = C;
  rr(ctx, -12, -12, 24, 22, 7); ctx.fill();
  ctx.strokeStyle = D; ctx.lineWidth = 2.2; ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,.28)';
  rr(ctx, -12, -12, 24, 8, 6); ctx.fill();
  // belt + emblem
  ctx.fillStyle = GOLD; ctx.fillRect(-12, 4, 24, 4);
  ctx.fillStyle = CREAM;
  ctx.beginPath(); ctx.arc(0, -4, 5.4, 0, 6.29); ctx.fill();
  text(ctx, u.glyph[0], 0, -3.6, 8.5, D, 'center', 900);
  // head
  ctx.fillStyle = skin;
  ctx.beginPath(); ctx.arc(0, -21, 9.5, 0, 6.29); ctx.fill();
  ctx.strokeStyle = 'rgba(90,50,20,.55)'; ctx.lineWidth = 1.6; ctx.stroke();
  // eyes (determined!)
  ctx.fillStyle = INK;
  ctx.beginPath(); ctx.arc(-3.4, -21, 1.5, 0, 6.29); ctx.arc(3.4, -21, 1.5, 0, 6.29); ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(-5, -25); ctx.lineTo(-1.6, -23.6); ctx.moveTo(5, -25); ctx.lineTo(1.6, -23.6); ctx.stroke();

  ctx.lineCap = 'round';
  if (u.key === 'blade') {
    // crest mohawk + big sunblade
    ctx.fillStyle = '#ffd34d';
    ctx.beginPath(); ctx.moveTo(-3, -29); ctx.quadraticCurveTo(0, -42, 6, -30); ctx.quadraticCurveTo(1, -33, -3, -29); ctx.fill();
    ctx.strokeStyle = skin; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(11, -6); ctx.lineTo(19, -14); ctx.stroke();
    ctx.strokeStyle = '#dfe9ee'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(19, -14); ctx.lineTo(30, -30); ctx.stroke();
    ctx.strokeStyle = GOLD; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(15, -11); ctx.lineTo(23, -17); ctx.stroke();
    // shield arm
    ctx.fillStyle = D;
    ctx.beginPath(); ctx.moveTo(-13, -10); ctx.lineTo(-21, -8); ctx.lineTo(-20, 8); ctx.lineTo(-13, 12); ctx.closePath(); ctx.fill();
    ctx.fillStyle = GOLD; ctx.beginPath(); ctx.arc(-16.6, 0, 3.4, 0, 6.29); ctx.fill();
  } else if (u.key === 'bow') {
    ctx.fillStyle = '#2e7d32'; // leaf cap
    ctx.beginPath(); ctx.ellipse(0, -28, 11, 5.4, -0.12, Math.PI, 0); ctx.fill();
    ctx.beginPath(); ctx.ellipse(9, -31, 6, 3, -0.7, 0, 6.29); ctx.fill();
    // longbow
    ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = 3.6;
    ctx.beginPath(); ctx.arc(15, -6, 19, -1.25, 1.25); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 1.4;
    const bx = 15 + 19 * Math.cos(1.25), by = 19 * Math.sin(1.25);
    ctx.beginPath(); ctx.moveTo(bx, -6 - by); ctx.lineTo(bx, -6 + by); ctx.stroke();
    ctx.strokeStyle = skin; ctx.lineWidth = 5.6;
    ctx.beginPath(); ctx.moveTo(10, -5); ctx.lineTo(18, -6); ctx.stroke();
    // quiver
    ctx.fillStyle = D; rr(ctx, -18, -14, 7, 16, 3); ctx.fill();
    ctx.strokeStyle = '#e8d9ae'; ctx.lineWidth = 2;
    for (const dx of [-16, -13.4]) { ctx.beginPath(); ctx.moveTo(dx, -14); ctx.lineTo(dx - 1, -21); ctx.stroke(); }
  } else if (u.key === 'storm') {
    // tall storm hat + rod with orb
    ctx.fillStyle = D;
    ctx.beginPath(); ctx.moveTo(-11, -27); ctx.lineTo(2, -48); ctx.lineTo(9, -27); ctx.closePath(); ctx.fill();
    ctx.fillStyle = C; ctx.beginPath(); ctx.ellipse(0, -27, 13, 4.4, 0, 0, 6.29); ctx.fill();
    text(ctx, 'ϟ', 0, -36, 13, '#ffd34d', 'center', 900);
    ctx.strokeStyle = '#5e3c16'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(17, 12); ctx.lineTo(21, -24); ctx.stroke();
    const glow = 0.75 + Math.sin(t * 5 + u.bob) * 0.25;
    ctx.fillStyle = `rgba(201,166,255,${glow})`;
    ctx.beginPath(); ctx.arc(21.6, -29, 7.4, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#f3eaff';
    ctx.beginPath(); ctx.arc(21.6, -29, 3.6, 0, 6.29); ctx.fill();
    ctx.strokeStyle = skin; ctx.lineWidth = 5.6;
    ctx.beginPath(); ctx.moveTo(10, -4); ctx.lineTo(18, -8); ctx.stroke();
  } else if (u.key === 'tide') {
    // hood + tide mace + wave charm
    ctx.fillStyle = C;
    ctx.beginPath(); ctx.arc(0, -22, 12.6, Math.PI * 0.95, Math.PI * 2.05); ctx.lineTo(10, -14); ctx.lineTo(-10, -14); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#7fe8d8';
    ctx.beginPath(); ctx.arc(0, -33, 4.2, 0, 6.29); ctx.fill();
    ctx.strokeStyle = '#5e3c16'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(16, 8); ctx.lineTo(21, -12); ctx.stroke();
    ctx.fillStyle = '#37c8d9';
    ctx.beginPath(); ctx.arc(22, -16, 6.4, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#bff3ff';
    ctx.beginPath(); ctx.arc(20, -18.4, 2.6, 0, 6.29); ctx.fill();
    ctx.strokeStyle = skin; ctx.lineWidth = 5.6;
    ctx.beginPath(); ctx.moveTo(10, -4); ctx.lineTo(17, 2); ctx.stroke();
  } else if (u.key === 'grapple') {
    // broad shoulders, chain + hook overhead
    ctx.fillStyle = C;
    ctx.beginPath(); ctx.arc(-13, -9, 7.4, 0, 6.29); ctx.arc(13, -9, 7.4, 0, 6.29); ctx.fill();
    ctx.strokeStyle = D; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#ffd34d'; // headband
    ctx.fillRect(-9.5, -28.6, 19, 4.6);
    ctx.beginPath(); ctx.moveTo(9.5, -26); ctx.lineTo(16, -20 + Math.sin(t * 3) * 1.6); ctx.lineTo(10, -22); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = skin; ctx.lineWidth = 6.4;
    ctx.beginPath(); ctx.moveTo(14, -8); ctx.lineTo(21, -18); ctx.stroke();
    ctx.strokeStyle = '#9fb4bd'; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.moveTo(21, -18);
    ctx.quadraticCurveTo(28, -28, 24, -36); ctx.stroke();
    ctx.strokeStyle = '#dfe9ee'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.arc(23, -38, 5, 0.4, 4.6); ctx.stroke();
  } else if (u.key === 'raider') {
    ctx.fillStyle = '#2b2b3a'; ctx.fillRect(-9.5, -29, 19, 5.4); // bandana
    ctx.fillStyle = '#2b2b3a';
    ctx.beginPath(); ctx.moveTo(-9, -24); ctx.lineTo(-16, -16); ctx.lineTo(-8, -19); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = skin; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(11, -6); ctx.lineTo(18, -14); ctx.stroke();
    ctx.strokeStyle = '#5e3c16'; ctx.lineWidth = 3.6;
    ctx.beginPath(); ctx.moveTo(15, -8); ctx.lineTo(24, -24); ctx.stroke();
    ctx.fillStyle = '#c7d3da';
    ctx.beginPath(); ctx.moveTo(24, -26); ctx.quadraticCurveTo(34, -22, 31, -12); ctx.quadraticCurveTo(25, -15, 22, -18); ctx.closePath(); ctx.fill();
  } else if (u.key === 'crossbow') {
    ctx.fillStyle = D;
    ctx.beginPath(); ctx.moveTo(-10, -27); ctx.lineTo(0, -38); ctx.lineTo(10, -27); ctx.closePath(); ctx.fill();
    // crossbow held level
    ctx.fillStyle = '#8a5a2b'; rr(ctx, 6, -9, 22, 5, 2); ctx.fill();
    ctx.strokeStyle = '#5e3c16'; ctx.lineWidth = 3.2;
    ctx.beginPath(); ctx.arc(27, -6.4, 11, -1.3, 1.3); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.lineWidth = 1.3;
    ctx.beginPath(); ctx.moveTo(30, -17); ctx.lineTo(30, 4.4); ctx.stroke();
    ctx.strokeStyle = skin; ctx.lineWidth = 5.4;
    ctx.beginPath(); ctx.moveTo(10, -4); ctx.lineTo(17, -6); ctx.stroke();
  } else if (u.key === 'brute') {
    ctx.fillStyle = '#3a3a46'; // iron helm
    ctx.beginPath(); ctx.arc(0, -23, 11, Math.PI, 0); ctx.fill();
    ctx.fillRect(-11, -24, 22, 3.6);
    ctx.fillStyle = '#c7d3da'; // horns
    for (const s of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(s * 10, -27); ctx.quadraticCurveTo(s * 19, -31, s * 18, -39);
      ctx.quadraticCurveTo(s * 13, -33, s * 8, -31); ctx.closePath(); ctx.fill();
    }
    ctx.strokeStyle = skin; ctx.lineWidth = 7;
    ctx.beginPath(); ctx.moveTo(12, -6); ctx.lineTo(20, -16); ctx.stroke();
    ctx.strokeStyle = '#5e3c16'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(17, -9); ctx.lineTo(27, -27); ctx.stroke();
    ctx.fillStyle = '#546e7a'; rr(ctx, 20, -38, 15, 13, 3); ctx.fill(); // anchor maul head
    ctx.strokeStyle = '#37474f'; ctx.lineWidth = 2; ctx.stroke();
  } else if (u.key === 'shaman') {
    // mask + gourd staff
    ctx.fillStyle = '#f3e2c7';
    ctx.beginPath(); ctx.ellipse(0, -21, 9, 11, 0, 0, 6.29); ctx.fill();
    ctx.strokeStyle = D; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#e4572e';
    ctx.beginPath(); ctx.arc(-3.4, -23, 1.9, 0, 6.29); ctx.arc(3.4, -23, 1.9, 0, 6.29); ctx.fill();
    ctx.strokeStyle = D; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, -16, 3.6, 0.25, Math.PI - 0.25); ctx.stroke();
    ctx.fillStyle = '#35c46e';
    for (let i = -1; i <= 1; i++) {
      ctx.save(); ctx.translate(i * 6, -33); ctx.rotate(i * 0.5);
      ctx.beginPath(); ctx.ellipse(0, -5, 3.4, 7, 0, 0, 6.29); ctx.fill(); ctx.restore();
    }
    ctx.strokeStyle = '#5e3c16'; ctx.lineWidth = 3.2;
    ctx.beginPath(); ctx.moveTo(18, 14); ctx.lineTo(21, -22); ctx.stroke();
    ctx.fillStyle = '#b5651d';
    ctx.beginPath(); ctx.arc(21.4, -27, 6, 0, 6.29); ctx.arc(21.4, -34, 4, 0, 6.29); ctx.fill();
  } else if (u.key === 'warden') {
    // crowned harbor warden, halberd, cape
    ctx.fillStyle = '#5e1018';
    ctx.beginPath(); ctx.moveTo(-13, -12); ctx.lineTo(-19, 24); ctx.lineTo(-6, 24); ctx.lineTo(-8, -8); ctx.closePath(); ctx.fill();
    ctx.fillStyle = GOLD;
    ctx.beginPath();
    ctx.moveTo(-10, -28); ctx.lineTo(-10, -37); ctx.lineTo(-5, -31); ctx.lineTo(0, -39);
    ctx.lineTo(5, -31); ctx.lineTo(10, -37); ctx.lineTo(10, -28); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#b97a08'; ctx.lineWidth = 1.8; ctx.stroke();
    ctx.strokeStyle = '#5e3c16'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(19, 20); ctx.lineTo(23, -30); ctx.stroke();
    ctx.fillStyle = '#dfe9ee';
    ctx.beginPath(); ctx.moveTo(23, -44); ctx.quadraticCurveTo(34, -36, 29, -24); ctx.quadraticCurveTo(24, -29, 22, -32); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e4572e';
    ctx.beginPath(); ctx.moveTo(23, -30); ctx.lineTo(36, -26 + Math.sin(t * 3.4) * 2); ctx.lineTo(23, -21); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = skin; ctx.lineWidth = 6.4;
    ctx.beginPath(); ctx.moveTo(11, -6); ctx.lineTo(20, -12); ctx.stroke();
  }
  if (u.flash > 0) {
    ctx.globalAlpha = u.flash * 0.55;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.ellipse(0, -6, 20, 30, 0, 0, 6.29); ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}

export function hpBar(ctx, x, y, w, frac, color) {
  ctx.fillStyle = 'rgba(15,35,28,.82)';
  rr(ctx, x - 1.5, y - 1.5, w + 3, 9, 4); ctx.fill();
  ctx.fillStyle = '#5a2d20';
  rr(ctx, x, y, w, 6, 3); ctx.fill();
  if (frac > 0) {
    ctx.fillStyle = color;
    rr(ctx, x, y, Math.max(5, w * frac), 6, 3); ctx.fill();
  }
}
