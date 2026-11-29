// Launch Radar v3: a token launch radar entry (Node 22, standard library only).
//
// The program reads the sealed snapshot from /input/snapshot.json (or --input
// <file|dir>), fits the value model in lib/model.ts on the snapshot's own
// like-for-like traded peers (each term kept only if two blind tests vote
// for it), fits token odds by logistic regression on the peers' record
// (each term kept only if it cuts the Brier score in both a 10-fold and a
// walk-forward test), ranks every rankable pre-token protocol by its
// odds-weighted launch value, writes the board to /output/board.json, and
// copies this repository's dashboard/ and screenshots/ to /output. Last, it
// writes /output/dossier.json, the summary the judge reads, with the
// vendored make.fun library.
//
// Before anything is written, verifyEntry below re-checks the board with its
// own eyes, independently of the model's boardIssue: the three lanes must
// account for every protocol exactly once, the sub-lanes must sum to their
// lanes, every watchlist slug must sit on the board, the checksum the
// dashboard will recompute must match the board it was computed from, and
// every row's verdict must be reproducible from its own figures (odds,
// launch value, capital, gas, hours). A radar that loses a protocol
// silently, or prices a verdict it cannot show the figures for, is refused
// here rather than in front of the gate.
//
// The dashboard is a static page, no framework and no network:
// dashboard/index.html, dashboard/app.css and dashboard/app.js read
// /output/data.js, which this program writes from the same board.
// Change the model, the page or the plan; keep the gate's shape.
//
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts --input ../input/snapshot.json

import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { boardChecksum, boardIssue, buildRadar, campaign, dataScript, parseSnapshot } from './lib/model.ts';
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
 * This entry's own second look, apart from the model's boardIssue. It
 * re-derives the verdict of a sample of rows from their own figures (it
 * recomputes every row's campaign from the snapshot, not from the row), and
 * checks the accounting, the checksum and the ranges from scratch.
 */
function verifyEntry(): string | null {
  const lanes = radar.lanes;
  if (lanes.ranked + lanes.live + lanes.set_aside !== lanes.total || lanes.total !== snapshot.protocols.length) {
    return `the lanes account for ${lanes.ranked}+${lanes.live}+${lanes.set_aside} of ${snapshot.protocols.length} protocols`;
  }
  if (lanes.ranked_watchlist + lanes.ranked_early + lanes.ranked_offlist !== lanes.ranked) {
    return `the ranked sub-lanes ${lanes.ranked_watchlist}+${lanes.ranked_early}+${lanes.ranked_offlist} do not sum to ${lanes.ranked}`;
  }
  if (lanes.live_priced + lanes.live_nocap !== lanes.live) {
    return `the live sub-lanes ${lanes.live_priced}+${lanes.live_nocap} do not sum to ${lanes.live}`;
  }
  if (lanes.aside_bridge + lanes.aside_liquid + lanes.aside_exchange + lanes.aside_versioned + lanes.aside_wrapped !== lanes.set_aside) {
    return `the set-aside sub-lanes do not sum to ${lanes.set_aside}`;
  }
  if (lanes.ranked !== board.length) return `the ranked lane holds ${lanes.ranked} but the board holds ${board.length} rows`;
  if (lanes.ranked_watchlist !== snapshot.watchlist.length) {
    return `the watchlist lane holds ${lanes.ranked_watchlist} but the snapshot's watchlist holds ${snapshot.watchlist.length}`;
  }
  const onBoard = new Set(board.map((r) => r.slug));
  for (const slug of snapshot.watchlist) if (!onBoard.has(slug)) return `watchlist slug ${slug} is not ranked`;
  if (boardChecksum(board) !== radar.board_checksum) return 'the board checksum does not match the board it was computed from';
  const bySlug = new Map(snapshot.protocols.map((p) => [p.slug, p]));
  for (const row of board) {
    const p = bySlug.get(row.slug);
    if (p === undefined) return `${row.slug} is not a snapshot protocol`;
    // Re-price the verdict from the snapshot's own figures and the row's odds and launch value.
    const again = campaign(p, row.age_days, row.odds, row.launch_value_usd);
    if (again.verdict !== row.verdict) return `${row.slug}'s verdict ${row.verdict} does not follow from its own figures (${again.verdict})`;
    if (Math.abs(again.net_per_hour - row.net_per_hour_usd) > 0.05) {
      return `${row.slug}'s net per hour $${row.net_per_hour_usd} does not follow from its own figures ($${again.net_per_hour.toFixed(2)})`;
    }
    if (again.gas_chain !== row.gas_chain) return `${row.slug}'s gas chain ${row.gas_chain} is not the cheapest it lists (${again.gas_chain})`;
    if (row.value_p10_usd > row.value_low_usd || row.value_p90_usd < row.value_high_usd) {
      return `${row.slug}'s outer range does not contain its printed range`;
    }
    if (row.farm_steps.length < 3) return `${row.slug} carries no farm plan worth the name`;
  }
  if (board.length > 0 && board[0]!.implied_value_usd < board[board.length - 1]!.implied_value_usd) return 'the board is not ranked by value';
  const impliedTotal = board.reduce((s, r) => s + r.implied_value_usd, 0);
  if (impliedTotal !== radar.implied_total_usd) return `the implied total $${impliedTotal} does not match the dashboard's $${radar.implied_total_usd}`;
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

const dashFiles = copyFiles(join(here, 'dashboard'), join(out, 'dashboard'));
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
    `token radar: model ${radar.model_version} fitted on ${radar.value.train_rows} like-for-like peers (${radar.value.excluded_peers} traded records screened out); value terms kept: ${radar.value.selected_terms.join(', ') || 'none'}; typical miss leave-one-out x${Math.exp(radar.value.loo_med).toFixed(2)}, walk-forward x${Math.exp(radar.value.wf_med).toFixed(2)}; odds terms kept: ${radar.odds.selected_terms.join(', ') || 'none'}; odds Brier 10-fold ${radar.odds.brier_10fold}, walk-forward ${radar.odds.brier_wf} (base ${radar.odds.brier_base_wf}); verdicts: ${radar.farm_count} FARM, ${radar.marginal_count} MARGINAL, ${radar.skip_count} SKIP\n` +
    `token radar: wrote ${join(out, 'board.json')}, ${join(out, 'data.js')}, ${join(out, 'dashboard')} (${dashFiles.length} files), ${join(out, 'screenshots')} (${shots.length} images) and ${join(out, 'dossier.json')}\n`,
);
