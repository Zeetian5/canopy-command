// Canopy Command — make.fun entry point (Node 22, standard library only).
// Copies game/ + screenshots/ beside this file into the output directory
// and writes dossier.json with the vendored make.fun library.
//
// Screenshot gate enforced here, before anything is handed in: 3-4 PNG or
// JPEG shots, each at most 256 KiB, long side at most 1280 px, short side
// at least 480 px. A gate failure exits 1 with the measured numbers, so a
// bad shot can never silently replace a good live entry.
//
// Local run:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Play it:    node serve.ts   ->  http://localhost:8080

import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const MAX_SHOT_BYTES = 256 * 1024;
const MAX_LONG_SIDE = 1280;
const MIN_SHORT_SIDE = 480;

/** Pixel dimensions from a PNG IHDR or JPEG SOF segment, else null. */
function imageSize(buf: Buffer): { w: number; h: number } | null {
  if (buf.length >= 24 && buf[0] === 0x89 && buf[1] === 0x50) {
    return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) };
  }
  if (buf.length >= 4 && buf[0] === 0xff && buf[1] === 0xd8) {
    let i = 2;
    while (i + 9 < buf.length) {
      if (buf[i] !== 0xff) { i++; continue; }
      const marker = buf[i + 1]!;
      const len = buf.readUInt16BE(i + 2);
      if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
        return { h: buf.readUInt16BE(i + 5), w: buf.readUInt16BE(i + 7) };
      }
      i += 2 + len;
    }
  }
  return null;
}

function checkScreenshots(dir: string): string[] {
  const problems: string[] = [];
  if (!existsSync(dir)) return ['screenshots/ is missing'];
  const shots = readdirSync(dir)
    .filter((name) => !name.startsWith('.') && /\.(png|jpe?g)$/i.test(name))
    .sort();
  if (shots.length < 3 || shots.length > 4) {
    problems.push(`screenshots/: ${shots.length} images, need 3 or 4`);
  }
  for (const name of shots) {
    const buf = readFileSync(join(dir, name));
    if (buf.length > MAX_SHOT_BYTES) {
      problems.push(`screenshots/${name}: ${buf.length} bytes over the ${MAX_SHOT_BYTES} byte cap`);
    }
    const size = imageSize(buf);
    if (!size) {
      problems.push(`screenshots/${name}: not a readable PNG or JPEG`);
      continue;
    }
    const long = Math.max(size.w, size.h);
    const short = Math.min(size.w, size.h);
    if (long > MAX_LONG_SIDE) {
      problems.push(`screenshots/${name}: ${size.w}x${size.h}, long side ${long} over ${MAX_LONG_SIDE}`);
    }
    if (short < MIN_SHORT_SIDE) {
      problems.push(`screenshots/${name}: ${size.w}x${size.h}, short side ${short} under ${MIN_SHORT_SIDE}`);
    }
  }
  return problems;
}

const gateProblems = checkScreenshots(join(here, 'screenshots'));
if (gateProblems.length > 0) {
  console.error('main.ts: screenshot gate failed, nothing handed in:');
  for (const p of gateProblems) console.error(`  ${p}`);
  process.exit(1);
}

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: MAX_SHOT_BYTES },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};
try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log('dossier.json written; screenshot gate passed');
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  process.exitCode = 1;
}
