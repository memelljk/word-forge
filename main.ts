// Word Forge — perakit dossier make.fun untuk entri ini.
//
// Jalankan dari folder repo ini:
//
//   MAKEFUN_OUTPUT_DIR=out node main.ts
//
// Yang dihasilkan di folder output: salinan game/ dan screenshots/,
// plus dossier.json dari buildDossier. Hanya standard library Node 22
// yang dipakai; tidak ada install, tidak ada build step.

import * as fs from 'node:fs';
import * as path from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

// Folder repo = folder tempat berkas ini berada.
const repoDir = path.dirname(fileURLToPath(import.meta.url));

// Folder output: dari environment, atau /output kalau tidak disetel.
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Batas-batas gate bounty ini, sama persis dengan yang dipakai scorer.
const gate = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

// Siapkan folder output, lalu salin game/ dan — bila ada — screenshots/.
fs.mkdirSync(outDir, { recursive: true });
fs.cpSync(path.join(repoDir, 'game'), path.join(outDir, 'game'), { recursive: true });
const shotsDir = path.join(repoDir, 'screenshots');
if (fs.existsSync(shotsDir)) {
  fs.cpSync(shotsDir, path.join(outDir, 'screenshots'), { recursive: true });
}

// Susun dossier dari isi folder output, lalu tulis ke dossier.json.
try {
  const dossier = buildDossier(outDir, gate);
  fs.writeFileSync(path.join(outDir, 'dossier.json'), dossier);
} catch (err) {
  if (err instanceof DossierError) {
    // Satu baris per penolakan: cap yang dilanggar, path, dan yang terukur.
    console.error(`dossier ditolak [${err.limit ?? 'bukan-cap'}]: ${err.message}`);
    process.exit(1);
  }
  throw err;
}
