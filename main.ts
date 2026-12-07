// Hand-in for Starlight Survey.
// Copies game/ and screenshots/ into the output directory and writes
// dossier.json there with the kit's buildDossier. Node 22, stdlib only.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output.
//
// Two sandbox lessons are baked in here (both reproduced locally, both
// failed with exit code 1 before this fix):
//  - The entry imports the kit as plain JavaScript
//    (./vendor/makefun-game.js, a tsc-compiled twin of makefun-game.ts
//    verified to write byte-identical dossiers). Node 22 before 22.18
//    has type stripping off unless --experimental-strip-types is passed,
//    so importing any .ts file fails there with ERR_UNKNOWN_FILE_EXTENSION.
//  - The output directory is cleared by removing its *contents*, never
//    the directory itself: the grader runs as uid 65534 with /output
//    writable but its parent / not writable, so rmSync('/output') dies
//    with EACCES (rmdir '/output').

import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.js';

const repoRoot = dirname(fileURLToPath(import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The caps the bounty sets for an entry: 160 KiB of dossier text, at most
// 4 screenshots of 256 KiB each, game/ at most 993 entries / 48 MiB,
// every game path at most 1,000 bytes.
const dossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
};

function copyIntoOutput(name) {
  cpSync(join(repoRoot, name), join(outDir, name), { recursive: true });
  console.log(`copied ${name}/`);
}

function clearOutputDir() {
  // Empty outDir without removing outDir itself: the grader runs as an
  // unprivileged user and /output's parent is not writable by it, so
  // removing the directory itself fails with EACCES. Removing the entries
  // inside it only needs write permission on outDir, which it has.
  let names;
  try {
    names = readdirSync(outDir);
  } catch (err) {
    if (err.code === 'ENOENT') {
      mkdirSync(outDir, { recursive: true });
      return;
    }
    throw err;
  }
  for (const name of names) {
    rmSync(join(outDir, name), { recursive: true, force: true });
  }
  mkdirSync(outDir, { recursive: true });
}

function handIn() {
  clearOutputDir();
  copyIntoOutput('game');
  copyIntoOutput('screenshots');

  let dossier;
  try {
    dossier = buildDossier(outDir, dossierCaps);
  } catch (err) {
    if (err instanceof DossierError) {
      console.error(`dossier refused: ${err.message}`);
    } else {
      console.error(err);
    }
    process.exit(1);
  }
  writeFileSync(join(outDir, 'dossier.json'), dossier);
  const bytes = statSync(join(outDir, 'dossier.json')).size;
  console.log(`wrote dossier.json (${bytes} bytes) to ${outDir}`);
  verifyOutput(bytes);
}

// Sanity checks on what was just written, before the run is declared a
// success: the page and the screenshots must be there, and the dossier
// must parse as the schema buildDossier claims to write.
function verifyOutput(dossierBytes) {
  const fail = (msg) => {
    console.error(`output check failed: ${msg}`);
    process.exit(1);
  };
  const indexPath = join(outDir, 'game', 'index.html');
  if (!existsSync(indexPath)) fail('game/index.html is missing from the output');
  if (statSync(indexPath).size === 0) fail('game/index.html is empty');
  const shotsDir = join(outDir, 'screenshots');
  if (!existsSync(shotsDir)) fail('screenshots/ is missing from the output');
  const shots = readdirSync(shotsDir).filter((name) => !name.startsWith('.'));
  if (shots.length < 3 || shots.length > 4) fail(`screenshots/ holds ${shots.length} images, expected 3 or 4`);
  for (const name of shots) {
    const size = statSync(join(shotsDir, name)).size;
    if (size === 0) fail(`screenshots/${name} is empty`);
    if (size > 262144) fail(`screenshots/${name} is ${size} bytes, over the 256 KiB cap`);
  }
  if (dossierBytes === 0) fail('dossier.json is empty');
  if (dossierBytes > 4 * 1024 * 1024) fail(`dossier.json is ${dossierBytes} bytes, over the 4 MiB cap`);
  let dossier;
  try {
    dossier = JSON.parse(readFileSync(join(outDir, 'dossier.json'), 'utf8'));
  } catch {
    fail('dossier.json does not parse as JSON');
  }
  if (dossier?.schema !== 'makefun/dossier/v1') fail(`dossier.json schema is ${String(dossier?.schema)}, expected makefun/dossier/v1`);
  if (!Array.isArray(dossier?.images) || dossier.images.length !== shots.length) {
    fail('dossier.json images do not match the screenshots copied');
  }
  if (typeof dossier?.text !== 'string' || dossier.text.length === 0) fail('dossier.json holds no source text');
  console.log(`output checks passed: ${shots.length} screenshots, dossier ${dossierBytes} bytes`);
}

handIn();
