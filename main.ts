// Lantern Kart GP hand-in program (Node 22, standard library only).
//
// The game itself is the game/ folder beside this file: plain static files
// a desktop browser plays offline, no build step and no network. This
// program copies game/ and screenshots/ into the output directory and
// writes dossier.json there using buildDossier from the kit library in
// vendor/makefun-game.ts, which is the summary the judge reads.
//
// Outside the grader, point MAKEFUN_OUTPUT_DIR at a folder to try it:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// To play the game locally instead: node serve.ts, then open the page.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The caps the scorer enforces. Only the text cap shapes the dossier bytes;
// the rest make this program refuse the same entries the scorer would:
// more than four screenshots or one over 256 KiB, a game/ tree over 993
// entries or 48 MiB, or a path inside game/ longer than 1000 bytes.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(outDir, { recursive: true });
cpSync(join(here, 'game'), join(outDir, 'game'), { recursive: true });
mkdirSync(join(outDir, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(outDir, 'screenshots'), { recursive: true });
}

try {
  const dossier = buildDossier(outDir, caps);
  writeFileSync(join(outDir, 'dossier.json'), dossier);
  console.log(`Lantern Kart GP handed in: dossier.json is ${dossier.length} bytes.`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`The dossier library refused this entry: ${err.message}`);
    console.error('Fix the named file, then run this program again.');
    process.exitCode = 1;
  } else {
    throw err;
  }
}
