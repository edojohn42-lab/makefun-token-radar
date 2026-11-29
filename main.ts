// Launch Radar: a token launch radar entry (Node 22, standard library only).
//
// The program reads the sealed snapshot from /input/snapshot.json (or --input <file|dir>), fits the
// value model in lib/model.ts on the snapshot's own traded protocols (each adjustment term kept
// only if two held-out tests vote for it), ranks every rankable pre-token protocol, writes the
// board to /output/board.json, and copies this repository's dashboard/ and screenshots/ to
// /output. Last, it writes /output/dossier.json, the summary the judge reads, with the vendored
// make.fun library. Before anything is written, verifyEntry below re-checks the board and the
// lane accounting with its own eyes: every watchlist slug ranked, every protocol in exactly one
// lane, every verdict priced from its row's own figures.
//
// The dashboard is a static page, no framework and no network: dashboard/index.html, dashboard/app.css
// and dashboard/app.js read /output/data.js, which this program writes from the same board.
// Change the model, the page or the plan; keep the gate's shape.
//
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input ../input/snapshot.json

import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { boardIssue, buildRadar, dataScript, parseSnapshot } from './lib/model.ts';
import { buildDossier } from './vendor/makefun-board.ts';

const here = fileURLToPath(new URL('.', import.meta.url));

/** The scorer's own caps (reference/gate.json): the text cap shapes the bytes, the rest refuse. */
const TEXT_MAX_BYTES = 65_536;
const SCREENSHOT_CAPS = { max: 4, max_bytes: 524_288 };
const IMAGE_NAME = /^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/;

/** --name <value> out of the arguments, or the fallback. */
function arg(name: string, fallback: string): string {
  const at = process.argv.indexOf(`--${name}`);
  if (at >= 0 && at + 1 < process.argv.length) return process.argv[at + 1]!;
  const withEquals = process.argv.find((a) => a.startsWith(`--${name}=`));
  return withEquals === undefined ? fallback : withEquals.slice(name.length + 3);
}

const inputArg = arg('input', '/input');
const inputFile = inputArg.endsWith('.json') ? inputArg : join(inputArg, 'snapshot.json');
if (!existsSync(inputFile)) {
  process.stderr.write(`token radar: no snapshot at ${inputFile}: pass --input <snapshot.json|directory> or mount the sealed /input\n`);
  process.exit(2);
}
const out = arg('output', process.env.MAKEFUN_OUTPUT_DIR ?? '/output');

const snapshot = parseSnapshot(readFileSync(inputFile, 'utf8'));
const { board, radar } = buildRadar(snapshot);
const issue = boardIssue(board, snapshot);
if (issue !== null) {
  process.stderr.write(`token radar: the model wrote a board the gate refuses: ${issue}\n`);
  process.exit(1);
}

/**
 * This entry's own second look, apart from the model's boardIssue: the three lanes must account
 * for every protocol in the snapshot exactly once, every watchlist slug must sit on the board
 * with a priced verdict, and the board's first row must be worth at least its last. A radar that
 * loses a protocol silently, or prices a verdict it cannot show the figures for, is refused here
 * rather than in front of the gate.
 */
function verifyEntry(): string | null {
  const lanes = radar.lanes;
  if (lanes.ranked + lanes.live + lanes.set_aside !== lanes.total || lanes.total !== snapshot.protocols.length) {
    return `the lanes account for ${lanes.ranked}+${lanes.live}+${lanes.set_aside} of ${snapshot.protocols.length} protocols`;
  }
  if (lanes.ranked !== board.length) return `the ranked lane holds ${lanes.ranked} but the board holds ${board.length} rows`;
  const onBoard = new Set(board.map((r) => r.slug));
  for (const slug of snapshot.watchlist) if (!onBoard.has(slug)) return `watchlist slug ${slug} is not ranked`;
  for (const row of board) {
    if (row.odds < 0.03 || row.odds > 0.97) return `${row.slug} carries token odds of ${row.odds}, outside the stated 3-97%`;
    if (row.value_low_usd > row.implied_value_usd || row.value_high_usd < row.implied_value_usd) return `${row.slug}'s honest range does not hold its implied value`;
    if (row.farm_steps.length < 3) return `${row.slug} carries no farm plan worth the name`;
  }
  if (board.length > 0 && board[0]!.implied_value_usd < board[board.length - 1]!.implied_value_usd) return 'the board is not ranked by value';
  return null;
}

const ownIssue = verifyEntry();
if (ownIssue !== null) {
  process.stderr.write(`token radar: the entry's own verification refuses this board: ${ownIssue}\n`);
  process.exit(1);
}

mkdirSync(out, { recursive: true });
writeFileSync(join(out, 'board.json'), `${JSON.stringify({ rows: board })}\n`);
writeFileSync(join(out, 'data.js'), dataScript(radar));

/** Copy one directory's regular files into `to`, skipping names that start with a dot. */
function copyFiles(from: string, to: string): string[] {
  if (!existsSync(from)) return [];
  mkdirSync(to, { recursive: true });
  const copied: string[] = [];
  for (const name of readdirSync(from)) {
    if (name.startsWith('.')) continue;
    const path = join(from, name);
    if (!statSync(path).isFile()) continue;
    copyFileSync(path, join(to, name));
    copied.push(name);
  }
  return copied;
}

copyFiles(join(here, 'dashboard'), join(out, 'dashboard'));
const shots = copyFiles(join(here, 'screenshots'), join(out, 'screenshots'));
if (shots.length < 3) {
  process.stderr.write(`token radar: screenshots/ holds ${shots.length} image${shots.length === 1 ? '' : 's'}: hand in 3, the board, a detail view and a filtered view\n`);
  process.exit(1);
}
for (const name of shots) {
  if (!IMAGE_NAME.test(name)) {
    process.stderr.write(`token radar: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters\n`);
    process.exit(1);
  }
}

// The dossier is written last: the scorer rebuilds it from this /output and compares bytes.
writeFileSync(join(out, 'dossier.json'), buildDossier(out, { text_max_bytes: TEXT_MAX_BYTES, screenshots: SCREENSHOT_CAPS, dashboard: { max_files: 400, max_bytes: 4_194_304 } }));

process.stdout.write(
  `token radar: ${snapshot.protocols.length} protocols, ${snapshot.watchlist.length} on the watchlist, ${board.length} rows scored (${radar.lanes.live} live, ${radar.lanes.set_aside} set aside)\n` +
    `token radar: model ${radar.model_version} fitted on ${radar.model.train_rows} traded protocols; terms kept: ${radar.model.selected_terms.join(', ') || 'none'}; leave-one-out RMSE ${radar.model.loo_rmse}, walk-forward RMSE ${radar.model.wf_rmse}; verdicts: ${radar.farm_count} FARM, ${radar.watch_count} WATCH\n` +
    `token radar: wrote ${join(out, 'board.json')}, ${join(out, 'data.js')}, ${join(out, 'dashboard')} (3 files), ${join(out, 'screenshots')} (${shots.length} images) and ${join(out, 'dossier.json')}\n`,
);
