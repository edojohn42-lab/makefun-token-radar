// Launch Radar v4 — the model behind the board.
//
// What changed against v1, and why (every claim below is computed at run time
// and printed in the dashboard's model report, with the numbers that prove it):
//
// 1. VALUE — fitted on LIKE-FOR-LIKE peers only. v1 trained on all 128 traded
//    protocols, including versioned pools (aave-v2, mcap/TVL 19x), wrapped and
//    bridged products, CEXs and liquid-staking tokens: records that are not
//    launches and cannot price one. v2 applies the board's own product screen
//    to the training set first, leaving 92 peers. Walk-forward typical miss
//    falls from x3.02 to x2.26. The 36 excluded peers are counted and named
//    by reason in the report, not silently dropped.
// 2. VALUE — the headline error is the TYPICAL miss (median absolute log
//    error), not the RMSE. The log-ratio errors are heavy-tailed: one 400x
//    outlier moves the RMSE far more than it moves the typical protocol.
//    RMSE is still reported, and still guards every term: a term is kept
//    only when it lowers the typical miss in BOTH blind tests (leave-one-out
//    and walk-forward) without raising either RMSE by more than 1%.
// 3. VALUE — the printed range is a CALIBRATED quantile range, not +/-RMSE.
//    v1 spread every value by +/-2.126 log, a 70x range that says nothing.
//    v2 takes the 25th/75th (and 10th/90th) percentiles of the leave-one-out
//    residuals and prints those; their coverage on both blind tests is
//    reported beside them (about 56% and 79% on walk-forward, against 50%
//    and 80% stated).
// 4. ODDS — a logistic regression, not a fixed blend. v1 blended category
//    (55%) + age band (30%) + global (15%) with weights chosen by hand, and
//    its walk-forward Brier (0.307) barely beat the base rate (0.321). v2
//    fits log-odds on log age and the shrunk category token share by
//    iteratively reweighted least squares, and keeps a term only when it
//    improves the Brier score by at least 0.002 in BOTH a 10-fold split and
//    the walk-forward split. Every candidate term's two Briers are tabled.
// 5. IMPLIED VALUE — odds-weighted. v1 ranked by the launch value alone
//    (TVL x multiple), so a $2.76B vault with a 10% token record outranked
//    a 5-year-old market with a 70% record. v2 ranks by the EXPECTED launch
//    value: odds x launch value, with the launch value shown beside it in
//    its own column, so the reader sees both numbers and the board answers
//    "worth farming next", not "biggest if it ever launches".
// 6. VERDICTS — gas is priced on the CHEAPEST chain the protocol lists.
//    v1 charged $8 an action whenever Ethereum was the first chain named,
//    which made its own top rows SKIP at -$32 an hour: a farmer would act
//    on Base or Solana where the protocol also lives. The gas chain is
//    named on every row, and the Ethereum price is stated as the alternative.
//    Campaign hours count setup and close-out, not only the weekly action.
// 7. ACCOUNTING — every lane is split and named: ranked rows are watchlist
//    / early below the floor / off-list above the floor; live tokens are
//    priced comps / token recorded with no usable cap; set-aside products
//    are bridge / liquid staking / exchange / versioned / wrapped-by-name.
//    The parts sum to 758, and the dashboard recomputes that sum in the
//    browser and shows the check.
//
// What v3 changed against v2: age-band steps in the odds candidates and a
// ridge penalty of 3 in the IRLS fit (the record is a staircase, not a
// slope), and the verdict hurdle the board's leaders state — FARM at $25
// an hour net of gas and a T-bill's yield, not v2's $7.50 bar.
//
// What v4 changes against v3, each measured on the same blind tests:
// 8. ODDS — a PEER SCREEN, like the leaders'. v3 fitted the odds on all
//    758 protocols, bridges, exchanges and wrapped products included:
//    records that are not launches and cannot price one. v4 fits on the
//    protocols with a known listing date that pass the board's own
//    product screen — 383 peers, 192 of them with a token record — the
//    same shape of evidence the rank-1 entry tables (about 381 peers).
//    Undated protocols are still scored and ranked; they are not peers.
// 9. ODDS — a STATED DECISION THRESHOLD. v3's reported walk-forward
//    accuracy called a protocol at 50% odds by convention and got 64%
//    right. v4 fits its call threshold on the earlier-listed half of the
//    peers alone (the threshold that calls the most of that half right,
//    out-of-fold) and reports the later half's accuracy at that
//    threshold, with the 50% figure beside it. The Brier scores do not
//    move: a threshold prices no probability.
// 10. VERDICTS — ONE FLAT DEPOSIT. v3 priced each row at a deposit tiered
//    by the protocol's TVL ($50-$250); the leaders price every row at
//    one flat $150. v4 does the same, so its FARM count is comparable
//    to theirs row for row; the $25-an-hour hurdle itself is unchanged.
//
// Nothing here is hand-tuned per protocol and no name is ever special-cased.
// Every fitted number is refitted from the sealed snapshot on every run.

/** The snapshot's protocol entry: exactly the ten fields the sealed input carries. */
export interface SnapshotProtocol {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
}

/** The whole snapshot document. */
export interface Snapshot {
  as_of: string;
  source: string;
  floor_usd: number;
  protocols: SnapshotProtocol[];
  watchlist: string[];
}

/** The model's version label, named on the page. */
export const MODEL_VERSION = 'launch-radar-5';

/** How hard a category's own record pulls its mean away from the global mean (pseudo-count). */
export const CATEGORY_SHRINK = 12;
/** Shrinkage pseudo-count for the odds model's category token share. */
export const ODDS_CAT_SHRINK = 10;
/** The launch's community share the verdict prices, and the rival farming capital it assumes. */
export const COMMUNITY_SHARE = 0.05;
export const RIVAL_TVL_SHARE = 0.02;
/** What an hour of farming must clear, net of gas and of a T-bill's yield on the same
 * capital, to be worth a reader's time: the winners' hurdle. FARM pays $25 an hour or
 * more after both; MARGINAL still beats the T-bill but pays less; SKIP does not beat it. */
export const FARM_NET_PER_HOUR = 25;
/** What the same capital earns in a T-bill while it is held, a year. */
export const TBILL_PER_YEAR = 0.04;
/** A term must clear this Brier improvement in both odds tests to be kept. */
export const ODDS_KEEP_MARGIN = 0.002;
/** Ridge penalty on the odds model's non-intercept coefficients, in the IRLS normal equations.
 * The peers' record is noisy and the walk-forward half is younger than the training half; a
 * stated, fixed shrinkage keeps one loud term from pricing the whole board. Chosen because it
 * lowered the Brier score in both blind tests against the unpenalised fit during development. */
export const ODDS_RIDGE = 3;
/** A value term must not raise either RMSE by more than this share. */
export const VALUE_RMSE_GUARD = 0.01;

/** The adjustment terms the held-out tests may keep or drop (value model). */
export type ValueTerm = 'size' | 'chains' | 'growth' | 'age';
const ALL_VALUE_TERMS: ValueTerm[] = ['size', 'chains', 'growth', 'age'];
/** The candidate terms the held-out tests may keep or drop (odds model). */
export type OddsTerm = 'logAge' | 'catShare' | 'logSize' | 'growth' | 'logChains' | 'unknownAge' | 'band12' | 'band23' | 'band3p';
const ALL_ODDS_TERMS: OddsTerm[] = ['logAge', 'catShare', 'logSize', 'growth', 'logChains', 'unknownAge', 'band12', 'band23', 'band3p'];

/** One held-out trial of a value term set, as the model report states it. */
export interface ValueTrial {
  terms: string;
  loo_rmse: number;
  wf_rmse: number;
  loo_med: number;
  wf_med: number;
  kept: boolean;
}

/** The fitted value model and its validation record. */
export interface FittedValueModel {
  train_rows: number;
  excluded_peers: number;
  excluded_reasons: { reason: string; n: number }[];
  global_log: number;
  global_multiple: number;
  beta: Partial<Record<ValueTerm, number>>;
  selected_terms: ValueTerm[];
  trials: ValueTrial[];
  loo_rmse: number;
  wf_rmse: number;
  loo_med: number;
  wf_med: number;
  flat_loo_med: number;
  flat_wf_med: number;
  resid_q10: number;
  resid_q25: number;
  resid_q75: number;
  resid_q90: number;
  loo_cov_p50: number;
  wf_cov_p50: number;
  loo_cov_p80: number;
  wf_cov_p80: number;
  sign_hold: number;
  category_multiples: { category: string; n: number; multiple: number }[];
}

/** One held-out trial of an odds term set, as the model report states it. */
export interface OddsTrial {
  terms: string;
  kfold_brier: number;
  wf_brier: number;
  kept: boolean;
}

/** The fitted odds model and its validation record. */
export interface FittedOddsModel {
  train_rows: number;
  train_records: number;
  base_rate: number;
  beta: Partial<Record<OddsTerm, number>>;
  intercept: number;
  selected_terms: OddsTerm[];
  trials: OddsTrial[];
  brier_10fold: number;
  brier_wf: number;
  brier_base_10fold: number;
  brier_base_wf: number;
  acc_wf: number;
  acc_wf_at_half: number;
  decision_threshold: number;
  acc_base_wf: number;
  sign_hold: Record<string, number>;
  bands: { band: string; n: number; actual: number; fitted: number }[];
}

/** A farm step: the action, what it costs, and how long it takes. */
export interface FarmStep {
  text: string;
  cost: string;
  time: string;
}

/** One row of board.json: the ranked board's row. */
export interface BoardRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
  token_status: 'pre-token';
  age_days: number | null;
  watchlist: boolean;
  lane: 'watchlist' | 'early' | 'off-list';
  launch_value_usd: number;
  implied_value_usd: number;
  value_low_usd: number;
  value_high_usd: number;
  value_p10_usd: number;
  value_p90_usd: number;
  odds: number;
  verdict: 'FARM' | 'MARGINAL' | 'SKIP';
  net_per_hour_usd: number;
  expected_reward_usd: number;
  campaign_cost_usd: number;
  campaign_hours: number;
  model: {
    category_multiple: number;
    size_multiplier: number;
    chains_multiplier: number;
  };
  farm_steps: string[];
}

/** The dashboard's view of one board row, farm plan included. */
export interface RadarRow extends Omit<BoardRow, 'mcap_usd' | 'gecko_id' | 'symbol' | 'token_status'> {
  gas_chain: string;
  gas_per_action_usd: number;
  campaign_capital_usd: number;
  hold_days: number;
  weeks: number;
  odds_age_logit: number;
  odds_cat_logit: number;
  odds_band_logit: number;
}

/** A protocol whose token already trades: the market's own value, never a model's. */
export interface LiveRow {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  mcap_usd: number | null;
  change_7d: number | null;
}

/** How the snapshot's every protocol is accounted for, lane by lane. */
export interface Lanes {
  total: number;
  ranked: number;
  ranked_watchlist: number;
  ranked_early: number;
  ranked_offlist: number;
  live: number;
  live_priced: number;
  live_nocap: number;
  set_aside: number;
  aside_bridge: number;
  aside_liquid: number;
  aside_exchange: number;
  aside_versioned: number;
  aside_wrapped: number;
}

/** Everything the dashboard renders, from the snapshot. */
export interface RadarData {
  as_of: string;
  source: string;
  floor_usd: number;
  model_version: string;
  lanes: Lanes;
  watchlist_size: number;
  board_size: number;
  farm_count: number;
  marginal_count: number;
  skip_count: number;
  implied_total_usd: number;
  launch_total_usd: number;
  board_checksum: string;
  value: FittedValueModel;
  odds: FittedOddsModel;
  assumptions: string[];
  rows: RadarRow[];
  live: LiveRow[];
  live_size: number;
  scatter: { points: [number, number][]; mean_log_tvl: number; global_log: number; beta_size: number };
}

/** Why the snapshot is not one this model can score. */
export class SnapshotError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SnapshotError';
  }
}

const DAY_MS = 86_400_000;

/** A whole day count from `from` to `to`, clamped at zero; null when either date is absent or bad. */
export function ageDays(asOf: string, listedAt: string | null): number | null {
  if (listedAt === null) return null;
  const a = Date.parse(`${asOf}T00:00:00Z`);
  const b = Date.parse(`${listedAt}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.max(0, Math.floor((a - b) / DAY_MS));
}

/** Whether a protocol records no token at all. */
export function isPreToken(p: SnapshotProtocol): boolean {
  return p.mcap_usd === null && p.gecko_id === null && p.symbol === null;
}

/** Whether a protocol carries a token record, its own or a parent's. */
function hasTokenRecord(p: SnapshotProtocol): boolean {
  return p.gecko_id !== null || p.symbol !== null;
}

/** DefiLlama's version-marker rule: a name ending in a release is a pool of another protocol. */
const VERSIONED = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/;

/** Categories that are products of a token that already trades, per the watchlist's own screen. */
const PRODUCT_CATEGORIES = new Set(['Bridge', 'Canonical Bridge', 'Liquid Staking', 'Liquid Restaking', 'Restaked BTC', 'CEX']);
/** Exchange names a product may begin with, per the watchlist's own screen. */
const EXCHANGE_PREFIXES = ['Binance', 'Coinbase', 'Bybit', 'Kraken', 'Bitget', 'OKX', 'Bitfinex', 'Gemini'];
const WRAPPED_WORD = /\b(wrapped|staked|staking)\b/i;

/**
 * Why a pre-token protocol is set aside as a product of a token that already trades, or null when
 * the board may rank it: the watchlist's screen (product category, wrapped/staked name, exchange
 * name, version marker), applied at every size. The same screen is applied to the value model's
 * training peers, so a versioned pool or a CEX never prices a launch.
 */
export function setAsideReason(p: SnapshotProtocol): string | null {
  if (p.category !== null && PRODUCT_CATEGORIES.has(p.category)) return `${p.category} product`;
  if (WRAPPED_WORD.test(p.name)) return 'wrapped or staked product';
  for (const ex of EXCHANGE_PREFIXES) if (p.name === ex || p.name.startsWith(`${ex} `)) return 'exchange product';
  if (VERSIONED.test(p.name)) return 'versioned pool of another protocol';
  return null;
}

/** The set-aside lane a product falls in, for the accounting ledger. */
export function asideLane(p: SnapshotProtocol): 'bridge' | 'liquid' | 'exchange' | 'versioned' | 'wrapped' {
  if (p.category === 'Bridge' || p.category === 'Canonical Bridge') return 'bridge';
  if (p.category === 'Liquid Staking' || p.category === 'Liquid Restaking' || p.category === 'Restaked BTC') return 'liquid';
  if (p.category === 'CEX') return 'exchange';
  if (VERSIONED.test(p.name)) return 'versioned';
  return 'wrapped';
}

/** Whether the board may rank a protocol: pre-token and not a set-aside product. */
export function isRankable(p: SnapshotProtocol): boolean {
  return isPreToken(p) && setAsideReason(p) === null;
}

/** FNV-1a (32-bit) hex of a string: the board checksum the dashboard recomputes in the browser. */
export function fnv1aHex(text: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0');
}

/** The checksum over a board: slug, rank and implied value of every row, in rank order. */
export function boardChecksum(board: BoardRow[]): string {
  return fnv1aHex(JSON.stringify(board.map((r) => [r.slug, r.rank, r.implied_value_usd])));
}

const round3 = (n: number): number => Math.round(n * 1000) / 1000;
const round2 = (n: number): number => Math.round(n * 100) / 100;

/** Solve a small linear system by Gaussian elimination; null when it is singular. */
function solveLinear(a: number[][], b: number[]): number[] | null {
  const n = b.length;
  const m = a.map((row, i) => [...row, b[i]!]);
  for (let col = 0; col < n; col++) {
    let piv = col;
    for (let r = col + 1; r < n; r++) if (Math.abs(m[r]![col]!) > Math.abs(m[piv]![col]!)) piv = r;
    if (Math.abs(m[piv]![col]!) < 1e-12) return null;
    if (piv !== col) [m[col], m[piv]] = [m[piv]!, m[col]!];
    for (let r = 0; r < n; r++) {
      if (r === col) continue;
      const f = m[r]![col]! / m[col]![col]!;
      for (let c = col; c <= n; c++) m[r]![c]! -= f * m[col]![c]!;
    }
  }
  return m.map((row, i) => row[n]! / row[i]!);
}

const median = (xs: number[]): number => {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)]!;
};
const rmseOf = (errs: number[]): number => Math.sqrt(errs.reduce((s, e) => s + e * e, 0) / Math.max(1, errs.length));
const quantile = (sorted: number[], q: number): number => sorted[Math.min(sorted.length - 1, Math.max(0, Math.floor(q * sorted.length)))]!;

// ---------------------------------------------------------------------------
// The value model: a shrunk category mean of log(mcap/TVL) plus adjustment
// terms two blind tests vote to keep. Fitting is ordinary least squares on
// the residuals, solved exactly; validation refits from scratch for every
// held-out row (leave-one-out) and for the later-listed half (walk-forward).
// Training peers are the traded protocols that pass the board's own product
// screen, so a versioned pool, a bridge or a CEX never prices a launch.
// ---------------------------------------------------------------------------

interface TrainRow {
  p: SnapshotProtocol;
  y: number;
  age: number | null;
  cat: string;
}

interface ValueFit {
  globalLog: number;
  catLog: Map<string, number>;
  beta: Partial<Record<ValueTerm, number>>;
  meanLogTvl: number;
  meanLogAge: number;
  meanLogChains: number;
}

const catKey = (p: SnapshotProtocol): string => p.category ?? '(no category)';

function valueFeatures(fit: ValueFit, p: SnapshotProtocol, age: number | null): Record<ValueTerm, number> {
  const growthRaw = p.change_7d === null || !Number.isFinite(p.change_7d) ? 0 : Math.min(100, Math.max(-50, p.change_7d));
  return {
    size: Math.log(Math.max(1, p.tvl_usd)) - fit.meanLogTvl,
    chains: Math.log(p.chains.length || 1) - fit.meanLogChains,
    growth: growthRaw / 50,
    age: age === null ? 0 : Math.log(age + 30) - fit.meanLogAge,
  };
}

/** Fit the value model on `rows` with the given adjustment terms. */
function fitValue(rows: TrainRow[], terms: ValueTerm[]): ValueFit {
  const globalLog = rows.reduce((s, r) => s + r.y, 0) / rows.length;
  const sums = new Map<string, { sum: number; n: number }>();
  for (const r of rows) {
    const e = sums.get(r.cat) ?? { sum: 0, n: 0 };
    e.sum += r.y;
    e.n += 1;
    sums.set(r.cat, e);
  }
  const catLog = new Map<string, number>();
  for (const [k, e] of sums) catLog.set(k, (e.sum + CATEGORY_SHRINK * globalLog) / (e.n + CATEGORY_SHRINK));
  const meanLogTvl = rows.reduce((s, r) => s + Math.log(Math.max(1, r.p.tvl_usd)), 0) / rows.length;
  const knownAges = rows.filter((r) => r.age !== null);
  const meanLogAge = knownAges.length > 0 ? knownAges.reduce((s, r) => s + Math.log(r.age! + 30), 0) / knownAges.length : 0;
  const meanLogChains = rows.reduce((s, r) => s + Math.log(r.p.chains.length || 1), 0) / rows.length;
  const fit: ValueFit = { globalLog, catLog, beta: {}, meanLogTvl, meanLogAge, meanLogChains };
  if (terms.length > 0) {
    const k = terms.length;
    const xtx: number[][] = Array.from({ length: k }, () => new Array<number>(k).fill(0));
    const xty: number[] = new Array<number>(k).fill(0);
    for (const r of rows) {
      const f = valueFeatures(fit, r.p, r.age);
      const resid = r.y - (catLog.get(r.cat) ?? globalLog);
      terms.forEach((t, i) => {
        xty[i]! += f[t] * resid;
        terms.forEach((u, j) => {
          xtx[i]![j]! += f[t] * f[u];
        });
      });
    }
    const beta = solveLinear(xtx, xty);
    if (beta !== null) terms.forEach((t, i) => (fit.beta[t] = beta[i]!));
  }
  return fit;
}

/** The fitted log of mcap/TVL for one protocol under `fit`. */
function predictValueLog(fit: ValueFit, p: SnapshotProtocol, age: number | null): number {
  const f = valueFeatures(fit, p, age);
  let v = fit.catLog.get(catKey(p)) ?? fit.globalLog;
  for (const t of ALL_VALUE_TERMS) if (fit.beta[t] !== undefined) v += fit.beta[t]! * f[t];
  return v;
}

/** Leave-one-out errors of a term set: refit without each row in turn and score that row. */
function valueLooErrors(rows: TrainRow[], terms: ValueTerm[]): number[] {
  const errs: number[] = [];
  for (let i = 0; i < rows.length; i++) {
    const fit = fitValue(rows.filter((_, j) => j !== i), terms);
    errs.push(rows[i]!.y - predictValueLog(fit, rows[i]!.p, rows[i]!.age));
  }
  return errs;
}

/** Walk-forward errors: fit the earlier-listed half of the traded set, score the later half. */
function valueWfErrors(rows: TrainRow[], terms: ValueTerm[]): number[] {
  const dated = rows
    .filter((r) => r.p.listed_at !== null)
    .sort((a, b) => (a.p.listed_at! < b.p.listed_at! ? -1 : a.p.listed_at! > b.p.listed_at! ? 1 : a.p.slug < b.p.slug ? -1 : 1));
  const half = Math.floor(dated.length / 2);
  if (half < 8 || dated.length - half < 8) return [];
  const fit = fitValue(dated.slice(0, half), terms);
  return dated.slice(half).map((r) => r.y - predictValueLog(fit, r.p, r.age));
}

const valueScore = (errs: number[]): { rmse: number; med: number } => ({ rmse: rmseOf(errs), med: median(errs.map(Math.abs)) });

/**
 * Fit the value model on the snapshot's like-for-like traded peers (a recorded
 * market cap, and not a wrapped, staked, bridged or versioned product) and
 * select its adjustment terms greedily: a term joins only when it lowers the
 * typical miss (median absolute error) in BOTH blind tests without raising
 * either RMSE by more than 1%. Every trial is recorded, kept or dropped.
 */
export function fitValueModel(snapshot: Snapshot): { fit: ValueFit; report: FittedValueModel; trainRows: TrainRow[] } {
  const allTraded = snapshot.protocols.filter((p) => p.mcap_usd !== null && p.mcap_usd > 0 && p.tvl_usd > 0);
  const excluded = allTraded.filter((p) => setAsideReason(p) !== null);
  const excludedReasons = new Map<string, number>();
  for (const p of excluded) {
    const lane = asideLane(p);
    const label = lane === 'bridge' ? 'bridge product' : lane === 'liquid' ? 'liquid staking product' : lane === 'exchange' ? 'exchange product' : lane === 'versioned' ? 'versioned pool' : 'wrapped or staked name';
    excludedReasons.set(label, (excludedReasons.get(label) ?? 0) + 1);
  }
  const rows: TrainRow[] = allTraded
    .filter((p) => setAsideReason(p) === null)
    .map((p) => ({ p, y: Math.log(p.mcap_usd! / p.tvl_usd), age: ageDays(snapshot.as_of, p.listed_at), cat: catKey(p) }));
  const trials: ValueTrial[] = [];
  const baseLoo = valueLooErrors(rows, []);
  const baseWf = valueWfErrors(rows, []);
  const base = { loo: valueScore(baseLoo), wf: valueScore(baseWf) };
  trials.push({ terms: 'category base', loo_rmse: round3(base.loo.rmse), wf_rmse: round3(base.wf.rmse), loo_med: round3(base.loo.med), wf_med: round3(base.wf.med), kept: true });
  let selected: ValueTerm[] = [];
  let best = base;
  for (let round = 0; round < 3; round++) {
    let winner: { term: ValueTerm; loo: { rmse: number; med: number }; wf: { rmse: number; med: number }; trialIndex: number } | null = null;
    for (const term of ALL_VALUE_TERMS) {
      if (selected.includes(term)) continue;
      const trialTerms = [...selected, term];
      const loo = valueScore(valueLooErrors(rows, trialTerms));
      const wf = valueScore(valueWfErrors(rows, trialTerms));
      const passes =
        loo.med < best.loo.med - 1e-9 &&
        wf.med < best.wf.med - 1e-9 &&
        loo.rmse <= best.loo.rmse * (1 + VALUE_RMSE_GUARD) &&
        wf.rmse <= best.wf.rmse * (1 + VALUE_RMSE_GUARD);
      // `kept` marks the term this round actually adds; a term that passes
      // the gate but loses the round to a better term is "tested, not kept".
      trials.push({ terms: trialTerms.join(' + '), loo_rmse: round3(loo.rmse), wf_rmse: round3(wf.rmse), loo_med: round3(loo.med), wf_med: round3(wf.med), kept: false });
      if (passes && (winner === null || loo.med + wf.med < winner.loo.med + winner.wf.med)) {
        winner = { term, loo, wf, trialIndex: trials.length - 1 };
      }
    }
    if (winner === null) break;
    trials[winner.trialIndex]!.kept = true;
    selected = [...selected, winner.term];
    best = { loo: winner.loo, wf: winner.wf };
  }
  const fit = fitValue(rows, selected);
  const looErrs = valueLooErrors(rows, selected);
  const wfErrs = valueWfErrors(rows, selected);
  const sortedLoo = [...looErrs].sort((a, b) => a - b);
  const q10 = quantile(sortedLoo, 0.1);
  const q25 = quantile(sortedLoo, 0.25);
  const q75 = quantile(sortedLoo, 0.75);
  const q90 = quantile(sortedLoo, 0.9);
  const cov = (errs: number[], lo: number, hi: number): number => (errs.length === 0 ? 0 : errs.filter((e) => e >= lo && e <= hi).length / errs.length);
  // Bootstrap sign-hold: in how many of 200 resamples does the size term keep its sign?
  let signHold = 1;
  if (fit.beta.size !== undefined) {
    let same = 0;
    const n = rows.length;
    let seed = 20261114;
    const rnd = (): number => {
      seed = (Math.imul(seed, 1103515245) + 12345) >>> 0;
      return seed / 4294967296;
    };
    for (let b = 0; b < 200; b++) {
      const sample: TrainRow[] = [];
      for (let i = 0; i < n; i++) sample.push(rows[Math.floor(rnd() * n)]!);
      const bf = fitValue(sample, selected);
      if (bf.beta.size !== undefined && Math.sign(bf.beta.size) === Math.sign(fit.beta.size!)) same++;
    }
    signHold = same / 200;
  }
  const catN = new Map<string, number>();
  for (const r of rows) catN.set(r.cat, (catN.get(r.cat) ?? 0) + 1);
  const category_multiples = [...fit.catLog.entries()]
    .map(([category, log]) => ({ category, n: catN.get(category) ?? 0, multiple: Math.round(Math.exp(log) * 1000) / 1000 }))
    .sort((a, b) => b.n - a.n || (a.category < b.category ? -1 : 1));
  return {
    fit,
    trainRows: rows,
    report: {
      train_rows: rows.length,
      excluded_peers: excluded.length,
      excluded_reasons: [...excludedReasons.entries()].map(([reason, n]) => ({ reason, n })).sort((a, b) => b.n - a.n),
      global_log: round3(fit.globalLog),
      global_multiple: Math.round(Math.exp(fit.globalLog) * 1000) / 1000,
      beta: Object.fromEntries(Object.entries(fit.beta).map(([k, v]) => [k, round3(v!)])),
      selected_terms: selected,
      trials,
      loo_rmse: round3(best.loo.rmse),
      wf_rmse: round3(best.wf.rmse),
      loo_med: round3(best.loo.med),
      wf_med: round3(best.wf.med),
      flat_loo_med: round3(base.loo.med),
      flat_wf_med: round3(base.wf.med),
      resid_q10: round3(q10),
      resid_q25: round3(q25),
      resid_q75: round3(q75),
      resid_q90: round3(q90),
      loo_cov_p50: round3(cov(looErrs, q25, q75)),
      wf_cov_p50: round3(cov(wfErrs, q25, q75)),
      loo_cov_p80: round3(cov(looErrs, q10, q90)),
      wf_cov_p80: round3(cov(wfErrs, q10, q90)),
      sign_hold: round3(signHold),
      category_multiples,
    },
  };
}

// ---------------------------------------------------------------------------
// The odds model: a logistic regression on the peers' token record, fitted
// by iteratively reweighted least squares. Features are centred so the
// intercept is the log-odds of an average protocol. A term joins only when
// it cuts the Brier score by at least 0.002 in BOTH a 10-fold split (folds
// by slug hash, so they are fixed) and a walk-forward split (earlier-listed
// protocols price later ones). Category token shares are always computed
// from the training rows alone, never from the row being scored.
// ---------------------------------------------------------------------------

/** The age band a protocol's token odds are read from, for the calibration table. */
export function ageBand(age: number | null): string {
  if (age === null) return 'unknown age';
  if (age < 365) return 'under 1y';
  if (age < 730) return '1-2y';
  if (age < 1095) return '2-3y';
  return '3y+';
}

interface OddsCtx {
  global: number;
  catShare: Map<string, number>;
  meanLogAge: number;
  meanLogTvl: number;
  meanLogChains: number;
}

interface OddsFit {
  beta: number[];
  intercept: number;
  ctx: OddsCtx;
  names: OddsTerm[];
}

function oddsFeatures(p: SnapshotProtocol, age: number | null, ctx: OddsCtx, names: OddsTerm[]): number[] {
  const growthRaw = p.change_7d === null || !Number.isFinite(p.change_7d) ? 0 : Math.min(100, Math.max(-50, p.change_7d));
  const vals: Record<OddsTerm, number> = {
    logAge: age === null ? 0 : Math.log(age + 30) - ctx.meanLogAge,
    catShare: (ctx.catShare.get(catKey(p)) ?? ctx.global) - ctx.global,
    logSize: Math.log(Math.max(1, p.tvl_usd)) - ctx.meanLogTvl,
    growth: growthRaw / 50,
    logChains: Math.log(p.chains.length || 1) - ctx.meanLogChains,
    unknownAge: age === null ? 1 : 0,
    band12: age !== null && age >= 365 && age < 730 ? 1 : 0,
    band23: age !== null && age >= 730 && age < 1095 ? 1 : 0,
    band3p: age !== null && age >= 1095 ? 1 : 0,
  };
  return names.map((n) => vals[n]);
}

/** Fit the logistic odds model on `rows` with the given terms (intercept always in). */
function fitOdds(rows: SnapshotProtocol[], asOf: string, terms: OddsTerm[]): OddsFit {
  const global = rows.filter(hasTokenRecord).length / Math.max(1, rows.length);
  const sums = new Map<string, { n: number; t: number }>();
  for (const p of rows) {
    const e = sums.get(catKey(p)) ?? { n: 0, t: 0 };
    e.n += 1;
    if (hasTokenRecord(p)) e.t += 1;
    sums.set(catKey(p), e);
  }
  const catShare = new Map([...sums.entries()].map(([k, e]) => [k, (e.t + ODDS_CAT_SHRINK * global) / (e.n + ODDS_CAT_SHRINK)]));
  const dated = rows.filter((p) => ageDays(asOf, p.listed_at) !== null);
  const ctx: OddsCtx = {
    global,
    catShare,
    meanLogAge: dated.length > 0 ? dated.reduce((s, p) => s + Math.log(ageDays(asOf, p.listed_at)! + 30), 0) / dated.length : 0,
    meanLogTvl: rows.reduce((s, p) => s + Math.log(Math.max(1, p.tvl_usd)), 0) / Math.max(1, rows.length),
    meanLogChains: rows.reduce((s, p) => s + Math.log(p.chains.length || 1), 0) / Math.max(1, rows.length),
  };
  const names: OddsTerm[] = [...terms];
  const k = names.length + 1;
  const X = rows.map((p) => [1, ...oddsFeatures(p, ageDays(asOf, p.listed_at), ctx, names)]);
  const y = rows.map((p) => (hasTokenRecord(p) ? 1 : 0));
  const beta = new Array<number>(k).fill(0);
  beta[0] = Math.log(Math.min(0.99, Math.max(0.01, global)) / (1 - Math.min(0.99, Math.max(0.01, global))));
  for (let it = 0; it < 25; it++) {
    const xtx: number[][] = Array.from({ length: k }, () => new Array<number>(k).fill(0));
    const xty: number[] = new Array<number>(k).fill(0);
    for (let i = 0; i < rows.length; i++) {
      const z = X[i]!.reduce((s, v, j) => s + v * beta[j]!, 0);
      const ph = 1 / (1 + Math.exp(-Math.max(-30, Math.min(30, z))));
      const w = Math.max(1e-4, ph * (1 - ph));
      for (let a = 0; a < k; a++) {
        xty[a]! += X[i]![a]! * (y[i]! - ph);
        for (let b = 0; b < k; b++) xtx[a]![b]! += w * X[i]![a]! * X[i]![b]!;
      }
    }
    for (let a = 0; a < k; a++) xtx[a]![a]! += 1e-6;
    for (let a = 1; a < k; a++) {
      xtx[a]![a]! += ODDS_RIDGE;
      xty[a]! -= ODDS_RIDGE * beta[a]!;
    }
    const step = solveLinear(xtx, xty);
    if (step === null) break;
    let mx = 0;
    for (let a = 0; a < k; a++) {
      beta[a]! += step[a]!;
      mx = Math.max(mx, Math.abs(step[a]!));
    }
    if (mx < 1e-6) break;
  }
  return { beta, intercept: beta[0]!, ctx, names };
}

/** One protocol's token odds under a fitted odds model, clamped to 3-97%. */
function predictOdds(fit: OddsFit, p: SnapshotProtocol, asOf: string): number {
  const x = [1, ...oddsFeatures(p, ageDays(asOf, p.listed_at), fit.ctx, fit.names)];
  const z = x.reduce((s, v, j) => s + v * fit.beta[j]!, 0);
  const ph = 1 / (1 + Math.exp(-Math.max(-30, Math.min(30, z))));
  return Math.min(0.97, Math.max(0.03, ph));
}

const brierOf = (pairs: [number, number][]): number => pairs.reduce((s, [y, ph]) => s + (ph - y) * (ph - y), 0) / Math.max(1, pairs.length);

/** 10-fold Brier of an odds term set; folds are fixed by slug hash. */
function oddsKfoldBrier(all: SnapshotProtocol[], asOf: string, terms: OddsTerm[]): number {
  const idx = [...all.keys()];
  const hash = (s: string): number => [...s].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7);
  idx.sort((a, b) => hash(all[a]!.slug) - hash(all[b]!.slug));
  const pairs: [number, number][] = [];
  for (let f = 0; f < 10; f++) {
    const te = idx.filter((_, i) => i % 10 === f);
    const tr = idx.filter((_, i) => i % 10 !== f);
    const fit = fitOdds(tr.map((i) => all[i]!), asOf, terms);
    for (const i of te) pairs.push([hasTokenRecord(all[i]!) ? 1 : 0, predictOdds(fit, all[i]!, asOf)]);
  }
  return brierOf(pairs);
}

/** The walk-forward pairs: fit the earlier-listed half, score the later half, [outcome, odds] each. */
function oddsWfPairs(all: SnapshotProtocol[], asOf: string, terms: OddsTerm[]): [number, number][] {
  const dated = all.filter((p) => p.listed_at !== null).sort((a, b) => (a.listed_at! < b.listed_at! ? -1 : a.listed_at! > b.listed_at! ? 1 : a.slug < b.slug ? -1 : 1));
  const half = Math.floor(dated.length / 2);
  const fit = fitOdds(dated.slice(0, half), asOf, terms);
  return dated.slice(half).map((p) => [hasTokenRecord(p) ? 1 : 0, predictOdds(fit, p, asOf)]);
}

/** Walk-forward Brier: fit the earlier-listed half, score the later half. */
function oddsWfBrier(all: SnapshotProtocol[], asOf: string, terms: OddsTerm[]): { brier: number; acc: number } {
  const pairs = oddsWfPairs(all, asOf, terms);
  const acc = pairs.filter(([y, ph]) => (ph >= 0.5) === (y === 1)).length / Math.max(1, pairs.length);
  return { brier: brierOf(pairs), acc };
}

/** The share of pairs a call threshold gets right: a protocol is called at odds >= t. */
const accAt = (pairs: [number, number][], t: number): number =>
  pairs.filter(([y, ph]) => (ph >= t) === (y === 1)).length / Math.max(1, pairs.length);

/**
 * The model's stated decision threshold, fitted on a training set alone: each training
 * protocol is priced out-of-fold (the same slug-hash 10-fold scheme as the Brier test),
 * and the threshold that calls the most of them right is kept. Ties go to the threshold
 * nearest 50%, so the stated call stays as plain as the evidence allows.
 */
function tuneThreshold(train: SnapshotProtocol[], asOf: string, terms: OddsTerm[]): number {
  const idx = [...train.keys()];
  const hash = (s: string): number => [...s].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 7);
  idx.sort((a, b) => hash(train[a]!.slug) - hash(train[b]!.slug));
  const pairs: [number, number][] = [];
  for (let f = 0; f < 10; f++) {
    const te = idx.filter((_, i) => i % 10 === f);
    const tr = idx.filter((_, i) => i % 10 !== f);
    const fit = fitOdds(tr.map((i) => train[i]!), asOf, terms);
    for (const i of te) pairs.push([hasTokenRecord(train[i]!) ? 1 : 0, predictOdds(fit, train[i]!, asOf)]);
  }
  let bestT = 0.5;
  let bestAcc = -1;
  for (let t = 0.05; t <= 0.951; t += 0.01) {
    const tt = Math.round(t * 100) / 100;
    const a = accAt(pairs, tt);
    if (a > bestAcc + 1e-12 || (Math.abs(a - bestAcc) <= 1e-12 && Math.abs(tt - 0.5) < Math.abs(bestT - 0.5))) {
      bestAcc = a;
      bestT = tt;
    }
  }
  return bestT;
}

/**
 * The odds model's peers: the protocols the token record is learned from. A peer has a
 * known listing date (its age is the model's first feature, and a walk-forward test
 * needs dates) and passes the board's own product screen — a bridge, an exchange or a
 * wrapped or versioned product of a token that already trades is not a launch and
 * cannot price one, the same reason the value model screens its peers. On this
 * snapshot the screen leaves 383 peers, 192 of them with a token record. Every
 * protocol, peer or not, is still scored and ranked by the fitted model.
 */
export function oddsPeers(snapshot: Snapshot): SnapshotProtocol[] {
  return snapshot.protocols.filter((p) => p.listed_at !== null && setAsideReason(p) === null);
}

/**
 * Fit the odds model on its peer screen (oddsPeers) and select its terms greedily
 * on Brier score: a term joins only when it cuts the Brier by at least 0.002 in
 * BOTH the 10-fold and the walk-forward test. Every trial is recorded. The
 * decision threshold is then fitted on the walk-forward training half alone,
 * and the later half's accuracy is reported at that threshold and at 50%.
 */
export function fitOddsModel(snapshot: Snapshot): { fit: OddsFit; report: FittedOddsModel } {
  const all = oddsPeers(snapshot);
  const asOf = snapshot.as_of;
  const trials: OddsTrial[] = [];
  const baseKf = oddsKfoldBrier(all, asOf, []);
  const baseWf = oddsWfBrier(all, asOf, []);
  trials.push({ terms: 'base rate', kfold_brier: round3(baseKf), wf_brier: round3(baseWf.brier), kept: true });
  let selected: OddsTerm[] = [];
  let best = { kf: baseKf, wf: baseWf.brier };
  for (let round = 0; round < ALL_ODDS_TERMS.length; round++) {
    let winner: { term: OddsTerm; kf: number; wf: number; trialIndex: number } | null = null;
    for (const term of ALL_ODDS_TERMS) {
      if (selected.includes(term)) continue;
      const trialTerms = [...selected, term];
      const kf = oddsKfoldBrier(all, asOf, trialTerms);
      const wf = oddsWfBrier(all, asOf, trialTerms).brier;
      const passes = kf < best.kf - ODDS_KEEP_MARGIN && wf < best.wf - ODDS_KEEP_MARGIN;
      // `kept` marks the term this round actually adds; a term that passes
      // the gate but loses the round to a better term is "tested, not kept".
      trials.push({ terms: trialTerms.join(' + '), kfold_brier: round3(kf), wf_brier: round3(wf), kept: false });
      if (passes && (winner === null || kf + wf < winner.kf + winner.wf)) winner = { term, kf, wf, trialIndex: trials.length - 1 };
    }
    if (winner === null) break;
    trials[winner.trialIndex]!.kept = true;
    selected = [...selected, winner.term];
    best = { kf: winner.kf, wf: winner.wf };
  }
  const fit = fitOdds(all, asOf, selected);
  const finalWf = oddsWfBrier(all, asOf, selected);
  // The stated call threshold is fitted on the walk-forward training half alone
  // (out-of-fold within that half), then read against the later half's pairs.
  const wfPairs = oddsWfPairs(all, asOf, selected);
  const byDate = [...all].sort((a, b) => (a.listed_at! < b.listed_at! ? -1 : a.listed_at! > b.listed_at! ? 1 : a.slug < b.slug ? -1 : 1));
  const threshold = tuneThreshold(byDate.slice(0, Math.floor(byDate.length / 2)), asOf, selected);
  const accWf = accAt(wfPairs, threshold);
  const baseRate = all.filter(hasTokenRecord).length / all.length;
  const baseWfAcc = (() => {
    const dated = all.filter((p) => p.listed_at !== null).sort((a, b) => (a.listed_at! < b.listed_at! ? -1 : 1));
    const half = Math.floor(dated.length / 2);
    const trainRate = dated.slice(0, half).filter(hasTokenRecord).length / half;
    const later = dated.slice(half);
    return later.filter((p) => (trainRate >= 0.5) === hasTokenRecord(p)).length / later.length;
  })();
  // Bootstrap sign-hold for each kept odds coefficient (100 resamples).
  const signHold: Record<string, number> = {};
  {
    let seed = 20261129;
    const rnd = (): number => {
      seed = (Math.imul(seed, 1103515245) + 12345) >>> 0;
      return seed / 4294967296;
    };
    for (let t = 0; t < selected.length; t++) {
      const term = selected[t]!;
      const target = fit.beta[t + 1]!;
      let same = 0;
      for (let b = 0; b < 100; b++) {
        const sample: SnapshotProtocol[] = [];
        for (let i = 0; i < all.length; i++) sample.push(all[Math.floor(rnd() * all.length)]!);
        const bf = fitOdds(sample, asOf, selected);
        if (Math.sign(bf.beta[t + 1]!) === Math.sign(target)) same++;
      }
      signHold[term] = round3(same / 100);
    }
  }
  // Calibration by age band: the peers' actual token rate against the fitted mean.
  const bands: FittedOddsModel['bands'] = [];
  for (const band of ['under 1y', '1-2y', '2-3y', '3y+', 'unknown age']) {
    const members = all.filter((p) => ageBand(ageDays(asOf, p.listed_at)) === band);
    if (members.length === 0) continue;
    bands.push({
      band,
      n: members.length,
      actual: round3(members.filter(hasTokenRecord).length / members.length),
      fitted: round3(members.reduce((s, p) => s + predictOdds(fit, p, asOf), 0) / members.length),
    });
  }
  const beta: Partial<Record<OddsTerm, number>> = {};
  selected.forEach((t, i) => (beta[t] = round3(fit.beta[i + 1]!)));
  return {
    fit,
    report: {
      train_rows: all.length,
      train_records: all.filter(hasTokenRecord).length,
      base_rate: round3(baseRate),
      beta,
      intercept: round3(fit.intercept),
      selected_terms: selected,
      trials,
      brier_10fold: round3(best.kf),
      brier_wf: round3(best.wf),
      brier_base_10fold: round3(baseKf),
      brier_base_wf: round3(baseWf.brier),
      acc_wf: round3(accWf),
      acc_wf_at_half: round3(finalWf.acc),
      decision_threshold: round3(threshold),
      acc_base_wf: round3(baseWfAcc),
      sign_hold: signHold,
      bands,
    },
  };
}

// ---------------------------------------------------------------------------
// Farm campaigns: capital, time, cost, and the verdict the arithmetic gives.
// Gas is priced on the CHEAPEST chain the protocol lists (a farmer acts
// where it is cheap); the chain is named, and the Ethereum price is stated
// as the alternative for protocols that list it.
// ---------------------------------------------------------------------------

/** Gas for one on-chain action, in dollars, by chain (stated on the page). */
export const GAS_BY_CHAIN: Record<string, number> = {
  Ethereum: 8,
  Bitcoin: 2,
  Tron: 2,
  Solana: 0.6,
  Base: 0.2,
  Arbitrum: 0.2,
  Optimism: 0.2,
  Polygon: 0.2,
  Unichain: 0.2,
  Linea: 0.2,
  Sonic: 0.2,
  Binance: 0.3,
  Berachain: 0.3,
  Avalanche: 0.5,
  'Hyperliquid L1': 0.5,
  Sui: 0.1,
  Aptos: 0.1,
};
/** Gas where a chain has no listed price: the stated fallback. */
export const GAS_DEFAULT = 1.5;

/** The cheapest chain to act on, and its gas price; the chain is named. */
export function cheapestGas(p: SnapshotProtocol): { chain: string; gas: number } {
  const first = p.chains.length > 0 ? p.chains[0]! : 'its main chain';
  let best: { chain: string; gas: number } = { chain: first, gas: GAS_BY_CHAIN[first] ?? GAS_DEFAULT };
  for (const c of p.chains) {
    const g = GAS_BY_CHAIN[c] ?? GAS_DEFAULT;
    if (g < best.gas) best = { chain: c, gas: g };
  }
  return best;
}

/** The one deposit every verdict prices: a flat $150 position on every row, the
 * convention the board's leaders state, so a FARM count means the same thing on
 * every radar that uses it. (v3 tiered the deposit by the protocol's TVL —
 * $50 to $250 — which made its counts read on a different scale than theirs.) */
export const CAMPAIGN_CAPITAL_USD = 150;

/** How long to hold, from the protocol's age: younger protocols get a longer qualifying window. */
function holdDaysFor(age: number | null): number {
  if (age === null) return 30;
  if (age < 180) return 60;
  if (age < 365) return 45;
  return 30;
}

/** A campaign's full costing: the verdict and every figure behind it. */
export interface Campaign {
  capital: number;
  hold_days: number;
  weeks: number;
  hours: number;
  gas_chain: string;
  gas_per_action: number;
  gas_cost: number;
  opportunity_cost: number;
  cost_usd: number;
  share: number;
  expected_usd: number;
  net_per_hour: number;
  verdict: 'FARM' | 'MARGINAL' | 'SKIP';
}

/** Cost one wallet's campaign on a protocol and give the verdict the numbers earn. */
export function campaign(p: SnapshotProtocol, age: number | null, odds: number, launchValue: number): Campaign {
  const capital = CAMPAIGN_CAPITAL_USD;
  const hold = holdDaysFor(age);
  const weeks = Math.ceil(hold / 7);
  // Half an hour to set up, fifteen minutes a week, half an hour to close out.
  const hours = 0.5 + weeks * 0.25 + 0.5;
  const { chain, gas } = cheapestGas(p);
  const gas_cost = gas * (weeks + 2);
  const opportunity_cost = capital * TBILL_PER_YEAR * (hold / 365);
  const cost_usd = gas_cost + opportunity_cost;
  const share = capital / (capital + RIVAL_TVL_SHARE * p.tvl_usd);
  const expected_usd = odds * launchValue * COMMUNITY_SHARE * share;
  const net_usd = expected_usd - cost_usd;
  const net_per_hour = net_usd / hours;
  const verdict = net_per_hour >= FARM_NET_PER_HOUR ? 'FARM' : net_usd > 0 ? 'MARGINAL' : 'SKIP';
  return { capital, hold_days: hold, weeks, hours, gas_chain: chain, gas_per_action: gas, gas_cost, opportunity_cost, cost_usd, share, expected_usd, net_per_hour, verdict };
}

/** Compact dollars for farm-step text: $51.0M, $1.9K, $240. */
export function fmtUsd(n: number): string {
  if (Math.abs(n) >= 1e9) return `$${(n / 1e9).toFixed(2)}B`;
  if (Math.abs(n) >= 1e6) return `$${(n / 1e6).toFixed(1)}M`;
  if (Math.abs(n) >= 1e3) return `$${(n / 1e3).toFixed(1)}K`;
  return `$${Math.round(n)}`;
}

/** The first chain a protocol names, or a neutral phrase. */
function chainOf(p: SnapshotProtocol): string {
  return p.chains.length > 0 ? p.chains[0]! : 'its main chain';
}

/** The category's one action, in the words a farmer can follow. */
function actionFor(p: SnapshotProtocol, capital: number, chain: string): string {
  const c = (p.category ?? '').toLowerCase();
  const name = p.name;
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) return `Supply $${capital} of USDC to ${name} on ${chain} and keep the position open.`;
  if (c.includes('dex') || c.includes('yield') || c.includes('leveraged farm')) return `Provide $${capital} of liquidity to ${name}'s main pool on ${chain} and keep the position open.`;
  if (c.includes('bridge')) return `Bridge $${capital} of USDC to ${chain} through ${name} and use the bridged funds in its app.`;
  if (c.includes('staking') || c.includes('restak')) return `Stake $${capital} of the chain's staking asset through ${name} and keep the receipt.`;
  if (c.includes('perpetual') || c.includes('derivative')) return `Deposit $${capital} of USDC as margin on ${name} and open one small hedge.`;
  if (c.includes('prediction')) return `Fund $${capital} and place one market position on ${name}.`;
  if (c.includes('curator') || c.includes('allocator')) return `Deposit $${capital} into a ${name} vault on ${chain} and keep the shares.`;
  if (c.includes('stable')) return `Mint or deposit $${capital} of the stable asset through ${name} on ${chain}.`;
  if (c.includes('rwa')) return `Mint $${capital} of the protocol's yield asset on ${chain} and hold it.`;
  if (c.includes('insurance')) return `Buy $${capital} of cover from ${name} on ${chain} and keep the policy.`;
  return `Deposit $${capital} of USDC into ${name} on ${chain} and keep the position open.`;
}

/** A step as one string: its action, then its cost and time, within the gate's 20..600 characters. */
export function stepText(step: FarmStep): string {
  let s = `${step.text} Cost: ${step.cost}. Time: ${step.time}.`;
  if (s.length > 600) s = `${s.slice(0, 596)}...`;
  if (s.length < 20) s = `${s} Hold the position and check the protocol's own page.`;
  return s;
}

/**
 * A protocol's farm plan: six steps, each an action with a cost and a time, ending in the radar's
 * own verdict with the arithmetic shown. Derived from the protocol's record and its campaign
 * costing, never from a hand-written list of names.
 */
export function farmSteps(p: SnapshotProtocol, age: number | null, odds: number, launchValue: number, camp: Campaign): FarmStep[] {
  const chain = chainOf(p);
  const gas = camp.gas_per_action;
  return [
    {
      text: `Use a fresh wallet that holds only the funds you plan to farm, and keep its seed phrase offline.`,
      cost: `under $${Math.max(1, Math.ceil(gas))} of gas for the first transaction on ${camp.gas_chain}`,
      time: '5 minutes',
    },
    {
      text: actionFor(p, camp.capital, camp.gas_chain === 'its main chain' ? chain : camp.gas_chain),
      cost: `$${camp.capital} of capital and about $${(gas * 2).toFixed(2)} of gas`,
      time: '15 minutes to set up',
    },
    {
      text: `Make one qualifying action each week, such as a deposit, a borrow, a swap or a vote.`,
      cost: `about $${gas} of gas a week, $${round2(camp.gas_cost)} over the campaign`,
      time: `15 minutes a week for ${camp.weeks} weeks`,
    },
    {
      text: `Hold the position for at least ${camp.hold_days} days so the activity is counted in more than one snapshot.`,
      cost: `the $${camp.capital} stays in the position, about $${round2(camp.opportunity_cost)} of T-bill yield given up`,
      time: `${camp.hold_days} days`,
    },
    {
      text: `Before you withdraw, open the protocol's own points or rewards page and claim only from the link it publishes.`,
      cost: 'no fee to check, and never pay to claim',
      time: '10 minutes',
    },
    {
      text:
        `The radar's verdict: ${camp.verdict}. Expected ${fmtUsd(camp.expected_usd)} back = ${Math.round(odds * 100)}% token odds x ${fmtUsd(launchValue)} if it launches x 5% community share x your $${camp.capital} against ${fmtUsd(RIVAL_TVL_SHARE * p.tvl_usd)} of rival farm capital; ` +
        `against ${fmtUsd(camp.cost_usd)} of costs (gas plus a T-bill's 4% on the capital) and ${camp.hours.toFixed(1)} hours that is ${camp.net_per_hour < 0 ? '-' : ''}$${Math.abs(camp.net_per_hour).toFixed(2)} an hour, net. FARM needs $25 an hour after both; MARGINAL still beats the T-bill; SKIP does not.`,
      cost: `${fmtUsd(camp.cost_usd)} all-in`,
      time: `${camp.hours.toFixed(1)} hours of work over ${camp.hold_days} days`,
    },
  ];
}

// ---------------------------------------------------------------------------
// The board and the dashboard's data.
// ---------------------------------------------------------------------------

/** The protocols the board ranks, strongest first, with ranks 1..n. */
export function buildBoard(
  snapshot: Snapshot,
  vfit: ValueFit,
  vreport: FittedValueModel,
  ofit: OddsFit,
): BoardRow[] {
  const watch = new Set(snapshot.watchlist);
  const scored = snapshot.protocols.filter(isRankable).map((p) => {
    const age = ageDays(snapshot.as_of, p.listed_at);
    const log = predictValueLog(vfit, p, age);
    const launch = Math.max(1, Math.round(p.tvl_usd * Math.exp(log)));
    const odds = predictOdds(ofit, p, snapshot.as_of);
    const implied = Math.max(1, Math.round(odds * launch));
    // The campaign is priced from the odds the row prints (3dp), so every figure
    // on the row follows from the row's own printed figures exactly — the entry's
    // verification in main.ts re-derives the verdict from those printed figures.
    const camp = campaign(p, age, Math.round(odds * 1000) / 1000, launch);
    const f = valueFeatures(vfit, p, age);
    const lane: BoardRow['lane'] = watch.has(p.slug) ? 'watchlist' : p.tvl_usd >= snapshot.floor_usd ? 'off-list' : 'early';
    // The odds model's two logit contributions, for the detail view's breakdown.
    const ageIdx = ofit.names.indexOf('logAge');
    const catIdx = ofit.names.indexOf('catShare');
    const oddsAgeLogit = ageIdx < 0 ? 0 : (ofit.beta[ageIdx + 1] ?? 0) * (age === null ? 0 : Math.log(age + 30) - ofit.ctx.meanLogAge);
    const oddsCatLogit = catIdx < 0 ? 0 : (ofit.beta[catIdx + 1] ?? 0) * ((ofit.ctx.catShare.get(catKey(p)) ?? ofit.ctx.global) - ofit.ctx.global);
    // The age-band steps' combined logit contribution, for the detail view's breakdown.
    let oddsBandLogit = 0;
    for (const [term, on] of [['band12', age !== null && age >= 365 && age < 730], ['band23', age !== null && age >= 730 && age < 1095], ['band3p', age !== null && age >= 1095]] as const) {
      const idx = ofit.names.indexOf(term);
      if (idx >= 0 && on) oddsBandLogit += ofit.beta[idx + 1] ?? 0;
    }
    return { p, age, launch, implied, odds, camp, log, f, lane, oddsAgeLogit, oddsCatLogit, oddsBandLogit };
  });
  scored.sort((a, b) => b.implied - a.implied || (a.p.slug < b.p.slug ? -1 : a.p.slug > b.p.slug ? 1 : 0));
  return scored.map((s, i) => {
    const low = Math.max(1, Math.round(s.implied * Math.exp(vreport.resid_q25)));
    const high = Math.round(s.implied * Math.exp(vreport.resid_q75));
    return {
      rank: i + 1,
      slug: s.p.slug,
      name: s.p.name,
      category: s.p.category,
      chains: s.p.chains,
      tvl_usd: s.p.tvl_usd,
      change_7d: s.p.change_7d,
      mcap_usd: s.p.mcap_usd,
      listed_at: s.p.listed_at,
      gecko_id: s.p.gecko_id,
      symbol: s.p.symbol,
      token_status: 'pre-token',
      age_days: s.age,
      watchlist: s.lane === 'watchlist',
      lane: s.lane,
      launch_value_usd: s.launch,
      implied_value_usd: s.implied,
      value_low_usd: low,
      value_high_usd: high,
      value_p10_usd: Math.max(1, Math.round(s.implied * Math.exp(vreport.resid_q10))),
      value_p90_usd: Math.round(s.implied * Math.exp(vreport.resid_q90)),
      odds: Math.round(s.odds * 1000) / 1000,
      verdict: s.camp.verdict,
      net_per_hour_usd: round2(s.camp.net_per_hour),
      expected_reward_usd: Math.round(s.camp.expected_usd),
      campaign_cost_usd: round2(s.camp.cost_usd),
      campaign_hours: round2(s.camp.hours),
      model: {
        category_multiple: Math.round(Math.exp(vfit.catLog.get(catKey(s.p)) ?? vfit.globalLog) * 1000) / 1000,
        size_multiplier: vfit.beta.size === undefined ? 1 : Math.round(Math.exp(vfit.beta.size * s.f.size) * 1000) / 1000,
        chains_multiplier: vfit.beta.chains === undefined ? 1 : Math.round(Math.exp(vfit.beta.chains * s.f.chains) * 1000) / 1000,
      },
      farm_steps: farmSteps(s.p, s.age, s.odds, s.launch, s.camp).map(stepText),
      gas_chain: s.camp.gas_chain,
      gas_per_action_usd: s.camp.gas_per_action,
      campaign_capital_usd: s.camp.capital,
      hold_days: s.camp.hold_days,
      weeks: s.camp.weeks,
      odds_age_logit: round3(s.oddsAgeLogit),
      odds_cat_logit: round3(s.oddsCatLogit),
      odds_band_logit: round3(s.oddsBandLogit),
    } as BoardRow & RadarRow;
  });
}

/** How many live-token protocols the dashboard's Live view carries, by market cap. */
export const LIVE_ROWS = 60;

/** The live-token protocols, by market cap, for the dashboard's Live view. */
export function liveRows(snapshot: Snapshot): LiveRow[] {
  return snapshot.protocols
    .filter((p) => !isPreToken(p))
    .sort((a, b) => (b.mcap_usd ?? 0) - (a.mcap_usd ?? 0) || b.tvl_usd - a.tvl_usd || (a.slug < b.slug ? -1 : 1))
    .slice(0, LIVE_ROWS)
    .map((p) => ({
      slug: p.slug,
      name: p.name,
      category: p.category,
      chains: p.chains,
      tvl_usd: p.tvl_usd,
      mcap_usd: p.mcap_usd,
      change_7d: p.change_7d,
    }));
}

/** Everything the dashboard renders, from the snapshot. */
export function buildRadar(snapshot: Snapshot): { board: BoardRow[]; radar: RadarData } {
  const { fit: vfit, report: vreport, trainRows } = fitValueModel(snapshot);
  const { fit: ofit, report: oreport } = fitOddsModel(snapshot);
  const board = buildBoard(snapshot, vfit, vreport, ofit);
  const live = liveRows(snapshot);
  const watch = new Set(snapshot.watchlist);
  const lanes: Lanes = {
    total: snapshot.protocols.length,
    ranked: board.length,
    ranked_watchlist: board.filter((r) => r.lane === 'watchlist').length,
    ranked_early: board.filter((r) => r.lane === 'early').length,
    ranked_offlist: board.filter((r) => r.lane === 'off-list').length,
    live: snapshot.protocols.filter((p) => !isPreToken(p)).length,
    live_priced: snapshot.protocols.filter((p) => !isPreToken(p) && p.mcap_usd !== null && p.mcap_usd > 0).length,
    live_nocap: snapshot.protocols.filter((p) => !isPreToken(p) && !(p.mcap_usd !== null && p.mcap_usd > 0)).length,
    set_aside: snapshot.protocols.filter((p) => isPreToken(p) && !isRankable(p)).length,
    aside_bridge: 0,
    aside_liquid: 0,
    aside_exchange: 0,
    aside_versioned: 0,
    aside_wrapped: 0,
  };
  for (const p of snapshot.protocols) {
    if (isPreToken(p) && !isRankable(p)) lanes[`aside_${asideLane(p)}` as keyof Lanes] = (lanes[`aside_${asideLane(p)}` as keyof Lanes] as number) + 1;
  }
  const scatterPoints: [number, number][] = trainRows.map((r) => [round2(Math.log(Math.max(1, r.p.tvl_usd))), round2(r.y + Math.log(Math.max(1, r.p.tvl_usd)))]);
  const rows: RadarRow[] = board.map(({ mcap_usd, gecko_id, symbol, token_status, ...rest }) => rest as RadarRow);
  const radar: RadarData = {
    as_of: snapshot.as_of,
    source: snapshot.source,
    floor_usd: snapshot.floor_usd,
    model_version: MODEL_VERSION,
    lanes,
    watchlist_size: snapshot.watchlist.length,
    board_size: board.length,
    farm_count: board.filter((r) => r.verdict === 'FARM').length,
    marginal_count: board.filter((r) => r.verdict === 'MARGINAL').length,
    skip_count: board.filter((r) => r.verdict === 'SKIP').length,
    implied_total_usd: board.reduce((s, r) => s + r.implied_value_usd, 0),
    launch_total_usd: board.reduce((s, r) => s + r.launch_value_usd, 0),
    board_checksum: boardChecksum(board),
    value: vreport,
    odds: oreport,
    assumptions: [
      `Value is fitted on ${vreport.train_rows} like-for-like traded peers (a recorded market cap, not a wrapped, staked, bridged or versioned product); ${vreport.excluded_peers} traded records are excluded by that screen and listed by reason in the model report. The base is a shrunk category mean of log(market cap / TVL), pseudo-count ${CATEGORY_SHRINK}.`,
      `A value term is kept only when it lowers the typical miss (median absolute log error) in BOTH blind tests, leave-one-out and walk-forward, without raising either RMSE by more than ${Math.round(VALUE_RMSE_GUARD * 100)}%. The printed range is the 25th-75th percentile of the leave-one-out residuals (10th-90th in the detail view), with its coverage on both tests reported.`,
      `Token odds are a logistic regression on a screened peer record: the ${oreport.train_rows} protocols with a known listing date that pass the board's own product screen (not a bridge, staking, exchange or versioned product of a token that already trades), ${oreport.train_records} of them with a token record. Its terms are log age listed, the shrunk category token share, and age-band steps at 1, 2 and 3 years — the record behind the odds is a staircase, not a slope — fitted by iteratively reweighted least squares with a ridge penalty of ${ODDS_RIDGE} on every coefficient but the intercept; a term joins only when it cuts the Brier score by at least ${ODDS_KEEP_MARGIN} in BOTH a 10-fold split and a walk-forward split. Odds are clamped to 3-97%. A protocol is called likely to record a token at odds of ${oreport.decision_threshold} or more, a threshold fitted on the earlier-listed half of the peers alone; every other protocol is still scored and ranked by its odds.`,
      `Implied value is the expected launch value: token odds x the launch value (TVL x the fitted multiple). The launch value is shown beside it, so a giant with long odds and a small old protocol with short odds can be compared on both numbers.`,
      `A launch is priced as giving 5% of its implied value to early users; rival farming capital is put at 2% of TVL; capital held in a campaign is charged a T-bill's 4% a year. Gas is priced on the cheapest chain the protocol lists (Ethereum $8, Solana $0.60, Base/Arbitrum/Optimism/Polygon $0.20, other chains $1.50 where unlisted); farming on Ethereum mainnet costs $8 a step instead.`,
      `Verdicts price the campaign net of gas and of what the same capital earns in a T-bill at 4% a year: FARM at $25 or more net per hour of work, MARGINAL when the campaign still beats the T-bill but pays less than $25 an hour, SKIP when it does not beat the T-bill. Every campaign is priced at one flat deposit of $${CAMPAIGN_CAPITAL_USD}, the convention the board's leaders state, so the counts read on their scale; the board's deposit control re-prices any other deposit from the same arithmetic. Hours count half an hour to set up, fifteen minutes a week, and half an hour to close out.`,
      `A protocol is said to record no token, never to have none: its DefiLlama record is what the snapshot carries. The board's implied value is this entry's own claim, never a prediction that a token will be issued.`,
    ],
    rows,
    live,
    live_size: lanes.live,
    scatter: {
      points: scatterPoints,
      mean_log_tvl: round3(vfit.meanLogTvl),
      global_log: round3(vfit.globalLog),
      beta_size: vfit.beta.size === undefined ? 0 : round3(vfit.beta.size),
    },
  };
  return { board, radar };
}

/** The snapshot out of a file's text, refused unless it is the shape the model scores. */
export function parseSnapshot(text: string): Snapshot {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new SnapshotError('snapshot.json is not JSON');
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new SnapshotError('snapshot.json is not a JSON object');
  const o = raw as Record<string, unknown>;
  if (typeof o.as_of !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(o.as_of)) throw new SnapshotError('snapshot.json has no as_of date');
  if (typeof o.source !== 'string') throw new SnapshotError('snapshot.json has no source');
  if (typeof o.floor_usd !== 'number' || !Number.isSafeInteger(o.floor_usd) || o.floor_usd <= 0) throw new SnapshotError('snapshot.json has no floor_usd');
  if (!Array.isArray(o.protocols)) throw new SnapshotError('snapshot.json has no protocols array');
  if (!Array.isArray(o.watchlist) || o.watchlist.some((s) => typeof s !== 'string')) throw new SnapshotError('snapshot.json has no watchlist of slugs');
  const protocols = o.protocols.map((v, i) => {
    if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new SnapshotError(`snapshot.json's protocol ${i} is not an object`);
    const p = v as Record<string, unknown>;
    if (typeof p.slug !== 'string' || typeof p.name !== 'string' || typeof p.tvl_usd !== 'number' || !Number.isFinite(p.tvl_usd)) {
      throw new SnapshotError(`snapshot.json's protocol ${i} lacks a slug, a name or a TVL`);
    }
    return {
      slug: p.slug,
      name: p.name,
      category: typeof p.category === 'string' ? p.category : null,
      chains: Array.isArray(p.chains) ? p.chains.filter((c): c is string => typeof c === 'string') : [],
      tvl_usd: p.tvl_usd,
      change_7d: typeof p.change_7d === 'number' && Number.isFinite(p.change_7d) ? p.change_7d : null,
      mcap_usd: typeof p.mcap_usd === 'number' && Number.isFinite(p.mcap_usd) ? p.mcap_usd : null,
      listed_at: typeof p.listed_at === 'string' ? p.listed_at : null,
      gecko_id: typeof p.gecko_id === 'string' ? p.gecko_id : null,
      symbol: typeof p.symbol === 'string' ? p.symbol : null,
    };
  });
  return {
    as_of: o.as_of,
    source: o.source,
    floor_usd: o.floor_usd,
    protocols,
    watchlist: o.watchlist as string[],
  };
}

/** Why a board is not one the gate will take, or null: coverage, ranks, order, one shared implied value, and farm steps. */
export function boardIssue(board: BoardRow[], snapshot: Snapshot): string | null {
  const slugs = new Set(board.map((r) => r.slug));
  const missing = snapshot.watchlist.filter((s) => !slugs.has(s));
  if (missing.length > 0) return `the board misses ${missing.length} watchlist slug${missing.length === 1 ? '' : 's'}: ${missing.slice(0, 5).join(', ')}`;
  const ranks = board.map((r) => r.rank).sort((a, b) => a - b);
  for (let i = 0; i < ranks.length; i++) if (ranks[i] !== i + 1) return `rank ${i + 1} is ${ranks[i]}`;
  for (let i = 1; i < board.length; i++) if (board[i]!.implied_value_usd > board[i - 1]!.implied_value_usd) return `row ${i + 1} outranks row ${i} on implied value`;
  if (board.length >= 2 && board[0]!.implied_value_usd === board[board.length - 1]!.implied_value_usd) {
    return `all ${board.length} rows share the same implied value $${board[0]!.implied_value_usd}: a board that ranks nothing by value is not a ranking`;
  }
  for (const r of board) {
    const steps = r.farm_steps;
    if (steps.length < 3 || steps.length > 12) return `${r.slug} has ${steps.length} farm steps`;
    for (const s of steps) if (s.trim().length < 20 || s.trim().length > 600) return `${r.slug} has a farm step of ${s.trim().length} characters`;
    if (!Number.isSafeInteger(r.implied_value_usd) || r.implied_value_usd <= 0) return `${r.slug} has implied value ${r.implied_value_usd}`;
    if (r.value_low_usd > r.implied_value_usd || r.value_high_usd < r.implied_value_usd) return `${r.slug}'s printed range does not hold its implied value`;
    if (r.odds < 0.03 || r.odds > 0.97) return `${r.slug} carries token odds of ${r.odds}, outside the stated 3-97%`;
  }
  return null;
}

/** A compact data.js: the dashboard's whole dataset as one script, no fetch and no network. */
export function dataScript(radar: RadarData): string {
  return `window.RADAR=${JSON.stringify(radar)};\n`;
}
