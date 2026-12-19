// Amber Runway — hand-in program (Node 22, standard library only).
//
// The playable game lives beside this file in game/ as plain static files
// (index.html plus its scripts and stylesheet; no build step, no network).
// This program copies game/ and screenshots/ into the output directory —
// /output in the grader, or MAKEFUN_OUTPUT_DIR when run locally — and then
// asks the vendored make.fun library to summarise that tree into
// dossier.json, the document the judge reads.
//
// Local check:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// The caps below are the scorer's own limits for this bounty. Only
// text_max_bytes shapes the dossier bytes; the rest make this program
// refuse exactly the entries the scorer would refuse (too many or too
// large screenshots, an oversized game tree, an over-long path), so a
// local run fails loudly instead of a submission failing silently.

import { cpSync, existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyTree(name: string): void {
  const from = join(here, name);
  const to = join(outDir, name);
  mkdirSync(to, { recursive: true });
  if (existsSync(from)) cpSync(from, to, { recursive: true });
}

mkdirSync(outDir, { recursive: true });
copyTree('game');
copyTree('screenshots');

// Preflight, so a local run says what is about to be judged before the
// dossier library has to refuse it: the page must exist and the cover
// screenshot (first by name) is named, since that is the judge's first look.
// This only reads directory listings; the dossier bytes stay deterministic
// for a given game/ and screenshots/, run after run.
const pagePresent = existsSync(join(outDir, 'game', 'index.html'));
const shots = readdirSync(join(outDir, 'screenshots'))
  .filter((name) => !name.startsWith('.'))
  .sort();
console.log(
  `amber-runway: game/index.html ${pagePresent ? 'present' : 'MISSING'}; ` +
  `${shots.length} screenshot(s)${shots.length > 0 ? `, cover ${shots[0]}` : ''}`,
);
if (!pagePresent || shots.length === 0) {
  console.error('amber-runway: fix the missing input above; no dossier can be built without it.');
  process.exitCode = 1;
}

try {
  const dossier = buildDossier(outDir, caps);
  writeFileSync(join(outDir, 'dossier.json'), dossier);
  console.log(`amber-runway: wrote dossier.json (${dossier.length} bytes) to ${outDir}`);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`amber-runway: no dossier.json written — ${err.message}`);
  if (err.limit !== null) console.error(`amber-runway: the cap that refused is ${err.limit}; fix that input and run again.`);
  process.exitCode = 1;
}
