// Static build and deterministic dossier exporter for Sunbreak Fjord (Node 22+).

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const ROOT_DIR = fileURLToPath(new URL('.', import.meta.url));
const DEST_DIR = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const GATE_CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function publishStaticBundle(sourceDir: string, targetDir: string): void {
  mkdirSync(targetDir, { recursive: true });
  cpSync(join(sourceDir, 'game'), join(targetDir, 'game'), { recursive: true });

  const targetShots = join(targetDir, 'screenshots');
  mkdirSync(targetShots, { recursive: true });
  const sourceShots = join(sourceDir, 'screenshots');
  if (existsSync(sourceShots)) {
    cpSync(sourceShots, targetShots, { recursive: true });
  }

  try {
    const serialized = buildDossier(targetDir, GATE_CAPS);
    writeFileSync(join(targetDir, 'dossier.json'), serialized);
  } catch (err) {
    if (err instanceof DossierError) {
      console.error(`Sunbreak Fjord dossier rejected: ${err.message}`);
      process.exitCode = 1;
      return;
    }
    throw err;
  }
}

publishStaticBundle(ROOT_DIR, DEST_DIR);
