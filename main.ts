// WORD MELT — make.fun hand-in program (Node 22, standard library only).
//
// What this does, in order:
//   1. Stages the entry: copies this repository's game/ and screenshots/
//      folders into the output directory (MAKEFUN_OUTPUT_DIR when set,
//      otherwise /output, which is where the grader looks).
//   2. Asks the vendored dossier library (vendor/makefun-game.ts) to build
//      dossier.json — the summary of the game the judge reads — under the
//      caps this bounty is scored with, and writes it beside the staged copy.
//   3. If the library refuses, prints a full refusal report: this file
//      re-audits the staged tree on its own, so EVERY problem is listed (the
//      library itself stops at the first), and the process exits 1.
//
// Run it locally the same way the grader does:
//   MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DossierError,
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
  type DossierCaps,
} from './vendor/makefun-game.ts';

/** The caps this bounty hands in under (its gate's numbers, not the library's looser defaults). */
const CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

const repoDir = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const fmt = (value: number): string => value.toLocaleString('en-US');

/** Copy one entry folder (game/ or screenshots/) from the repo into the output directory, when it exists. */
function stageFolder(name: 'game' | 'screenshots'): void {
  const from = join(repoDir, name);
  if (existsSync(from)) cpSync(from, join(outputDir, name), { recursive: true });
}

/**
 * Audit a staged hand-in directory and return every problem found, in plain
 * words. This mirrors the rules buildDossier enforces (entry counts, byte
 * totals, path lengths, the index page, screenshot count/size/format) but is
 * written independently and never stops early, so a refused run can report
 * all of its problems at once instead of one per attempt.
 */
function auditHandIn(dir: string): string[] {
  const problems: string[] = [];
  const push = (text: string): void => {
    problems.push(text);
  };
  const statOrNull = (path: string) => {
    try {
      return lstatSync(path);
    } catch {
      return null;
    }
  };

  // ---- game/: a tree of plain files with index.html at its root ----
  const gameDir = join(dir, 'game');
  const gameStat = statOrNull(gameDir);
  if (gameStat === null || !gameStat.isDirectory()) {
    push('game/ is missing or is not a directory — the game itself (its index.html and assets) belongs there.');
  } else {
    let entryCount = 0;
    let byteTotal = 0;
    let indexBytes: number | null = null;
    const oversizedPaths: string[] = [];
    const pending: string[] = ['']; // paths relative to game/, '' is its root
    while (pending.length > 0) {
      const rel = pending.pop() as string;
      const abs = rel === '' ? gameDir : join(gameDir, rel);
      let names: string[];
      try {
        names = readdirSync(abs).sort(); // sorted, so the audit's report order never depends on the filesystem
      } catch {
        push(`game/${rel === '' ? '' : rel + '/'} could not be listed.`);
        continue;
      }
      for (const name of names) {
        const childRel = rel === '' ? name : `${rel}/${name}`;
        const childAbs = join(gameDir, childRel);
        const st = statOrNull(childAbs);
        entryCount += 1;
        const pathBytes = Buffer.byteLength(childRel, 'utf8');
        const pathCap = CAPS.game_path_max_bytes ?? GAME_PATH_MAX_BYTES;
        if (pathBytes > pathCap) oversizedPaths.push(`game/${childRel} (${fmt(pathBytes)}-byte path, cap ${fmt(pathCap)})`);
        if (st === null) {
          push(`game/${childRel} vanished while it was being audited.`);
        } else if (st.isDirectory()) {
          pending.push(childRel);
        } else if (st.isFile()) {
          byteTotal += st.size;
          if (childRel === 'index.html') indexBytes = st.size;
        } else {
          push(`game/${childRel} is a link or special file — game/ may hold plain files and folders only.`);
        }
      }
    }
    for (const line of oversizedPaths.slice(0, 5)) push(`path too long: ${line}.`);
    if (oversizedPaths.length > 5) push(`…plus ${fmt(oversizedPaths.length - 5)} more paths over the cap.`);
    if (CAPS.game_max_files !== undefined && entryCount > CAPS.game_max_files) {
      push(`game/ holds ${fmt(entryCount)} entries — the cap is ${fmt(CAPS.game_max_files)}.`);
    }
    if (CAPS.game_max_bytes !== undefined && byteTotal > CAPS.game_max_bytes) {
      push(`game/ files total ${fmt(byteTotal)} bytes — the cap is ${fmt(CAPS.game_max_bytes)}.`);
    }
    if (indexBytes === null) push('game/index.html is missing — it is the page the judge opens, at game/\'s root.');
    else if (indexBytes > INDEX_HTML_MAX_BYTES) push(`game/index.html is ${fmt(indexBytes)} bytes — the cap is ${fmt(INDEX_HTML_MAX_BYTES)}.`);
  }

  // ---- screenshots/: a handful of PNG/JPEG stills, first by name is the cover ----
  const shotsDir = join(dir, 'screenshots');
  const shotsStat = statOrNull(shotsDir);
  if (shotsStat === null || !shotsStat.isDirectory()) {
    push('screenshots/ is missing or is not a directory — the stills of the game belong there.');
  } else {
    const maxCount = Math.min(CAPS.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
    const maxBytes = Math.min(CAPS.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
    let names: string[] = [];
    try {
      names = readdirSync(shotsDir)
        .filter((name) => !name.startsWith('.') && (statOrNull(join(shotsDir, name))?.isFile() ?? false))
        .sort();
    } catch {
      push('screenshots/ could not be listed.');
    }
    if (names.length === 0) push('screenshots/ holds no stills — at least one PNG or JPEG is required.');
    if (names.length > maxCount) push(`screenshots/ holds ${fmt(names.length)} stills — the cap is ${fmt(maxCount)}: ${names.join(', ')}.`);
    const pngMagic = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
    for (const name of names) {
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
        push(`screenshots/${name}: file names are 1–128 characters of letters, digits and . _ -, not starting with . or -.`);
      }
      const path = join(shotsDir, name);
      const st = statOrNull(path);
      if (st !== null && st.size > maxBytes) {
        push(`screenshots/${name} is ${fmt(st.size)} bytes — the cap is ${fmt(maxBytes)}.`);
      }
      let head: Buffer = Buffer.alloc(0);
      try {
        head = readFileSync(path).subarray(0, 8);
      } catch {
        push(`screenshots/${name} could not be read.`);
        continue;
      }
      const looksPng = head.length === 8 && pngMagic.every((byte, i) => head[i] === byte);
      const looksJpeg = head.length >= 3 && head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
      if (!looksPng && !looksJpeg) push(`screenshots/${name} is neither PNG nor JPEG — screenshots/ holds stills only.`);
    }
  }

  return problems;
}

/** Stage the entry, build its dossier, and report the outcome. Returns the process exit code. */
function handIn(): number {
  mkdirSync(outputDir, { recursive: true });
  // Never let a dossier.json from an earlier run survive this one: if this
  // run is refused, a stale file left in the output directory would look
  // exactly like a successful hand-in to whatever reads the directory next.
  rmSync(join(outputDir, 'dossier.json'), { force: true });
  stageFolder('game');
  stageFolder('screenshots');

  let dossier: Uint8Array;
  try {
    dossier = buildDossier(outputDir, CAPS);
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    const problems = auditHandIn(outputDir);
    console.error('main.ts: no dossier.json written — buildDossier refused this hand-in.');
    if (problems.length > 0) {
      console.error(`A full re-audit of the staged copy found ${problems.length} problem(s):`);
      for (const problem of problems) console.error(`  - ${problem}`);
    } else {
      console.error('A full re-audit of the staged copy found no problem of its own; the refusal is the library\'s alone.');
    }
    console.error(`buildDossier stopped at: ${err.message}`);
    return 1;
  }

  const dossierPath = join(outputDir, 'dossier.json');
  writeFileSync(dossierPath, dossier);
  // Read the dossier back and compare: a hand-in is only done when the bytes
  // on disk are exactly the bytes the library produced (a short write or a
  // racing cleanup must never pass silently). buildDossier returns bytes,
  // not text, so the comparison is byte for byte.
  const onDisk = readFileSync(dossierPath);
  if (!onDisk.equals(Buffer.from(dossier))) {
    console.error('main.ts: dossier.json on disk does not match what buildDossier produced — treating the hand-in as failed.');
    return 1;
  }
  console.log(`main.ts: handed in — game/ and screenshots/ staged in ${outputDir}, dossier.json written (${fmt(dossier.byteLength)} bytes).`);
  return 0;
}

process.exitCode = handIn();
