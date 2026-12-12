// Lantern Cartographer hand-in program (Node 22, standard library only).
// Copies game/ and screenshots/ from beside this file into the output
// directory and writes dossier.json with the vendored make.fun library.
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { chmodSync, cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The output directory itself is never chmodded: the grader mounts it
// writable but owned by another uid, so chmod there would fail the run.
// Subfolders this program creates are made readable immediately instead.
mkdirSync(out, { recursive: true });

function copyTreeIntoOutput(sourceName: string): void {
  const target = join(out, sourceName);
  mkdirSync(target, { recursive: true });
  chmodSync(target, 0o755);
  cpSync(join(here, sourceName), target, { recursive: true });
  makeTreeReadable(target);
}

function makeTreeReadable(dir: string): void {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      chmodSync(path, 0o755);
      makeTreeReadable(path);
    } else if (entry.isFile()) {
      chmodSync(path, 0o644);
    }
  }
}

copyTreeIntoOutput('game');
if (existsSync(join(here, 'screenshots'))) {
  copyTreeIntoOutput('screenshots');
} else {
  const shots = join(out, 'screenshots');
  mkdirSync(shots, { recursive: true });
  chmodSync(shots, 0o755);
}

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  const dossier = buildDossier(out, caps);
  const dossierPath = join(out, 'dossier.json');
  writeFileSync(dossierPath, dossier);
  chmodSync(dossierPath, 0o644);
  const gameBytes = statSync(join(out, 'game', 'index.html')).size;
  console.log('Lantern Cartographer handed in: game/index.html ' + gameBytes + ' bytes, dossier.json written.');
} catch (err) {
  if (err instanceof DossierError) {
    console.error('main.ts: no dossier.json written: ' + err.message);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
