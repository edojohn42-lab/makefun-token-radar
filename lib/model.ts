// Launch Radar's model: one sealed snapshot of the protocol universe in, one ranked board out.
//
// Nothing here is hand-tuned per protocol and no name is ever special-cased. Three pieces:
//
// 1. VALUE. Among the snapshot's protocols whose token already trades with a recorded market cap,
//    the log of mcap/TVL is fitted as a shrunk category mean plus adjustment terms. Every candidate
//    term (size, growth, age) is kept only if it lowers the held-out error in BOTH of two blind
//    tests run at fit time: leave-one-out over the traded set, and a walk-forward split that fits
//    the earlier-listed half and scores the later half. The fitted terms, the dropped terms and
//    both tests' numbers are reported in the dashboard's model report, exactly as computed.
//    A row's honest range is its implied value spread by the final model's leave-one-out error.
//
// 2. ODDS. The chance a pre-token protocol ever issues a token, read off its peers' record: over
//    all 758 protocols, the share that carry a token record, blended from the protocol's category
//    rate and its age band's rate (each shrunk toward the global rate) and the global rate itself.
//
// 3. VERDICT. A farm campaign's expected take is odds x implied value x a 5% community share of
//    the launch, of which one wallet with the campaign's capital captures its share against rival
//    farming capital put at 2% of TVL. Net of gas and the capital's opportunity cost, divided by
//    the campaign's hours, that is a net $/hour and a verdict: FARM, WATCH or SKIP. The two
//    assumptions (5%, 2%) are stated here and on the page, not hidden in the arithmetic.
//
// The board ranks every pre-token protocol that is not a wrapped, staked, bridged or versioned
// product of a token that already trades — the same screen the house's watchlist states, applied
// at every size, not only above the floor. The other protocols are accounted for, not dropped:
// the ones whose token already trades are the live lane, and the products are the set-aside lane.
// Ranked + live + set aside = every protocol in the snapshot.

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
export const MODEL_VERSION = 'launch-radar-2';

/** How hard a category's own record pulls its mean away from the global mean (pseudo-count). */
export const CATEGORY_SHRINK = 12;
/** Shrinkage pseudo-counts for the odds model's category and age-band rates. */
export const ODDS_CAT_SHRINK = 10;
export const ODDS_BAND_SHRINK = 20;
/** The launch's community share the verdict prices, and the rival farming capital it assumes. */
export const COMMUNITY_SHARE = 0.05;
export const RIVAL_TVL_SHARE = 0.02;
/** What an hour of farming must clear, net, for each verdict. */
export const FARM_NET_PER_HOUR = 7.5;
export const WATCH_NET_PER_HOUR = 1.5;

/** The adjustment terms the held-out tests may keep or drop. */
export type TermName = 'size' | 'growth' | 'age';
const ALL_TERMS: TermName[] = ['size', 'growth', 'age'];

/** One held-out trial of a term set, as the model report states it. */
export interface TermTrial {
  terms: string;
  loo_rmse: number;
  wf_rmse: number;
  kept: boolean;
}

/** The fitted value model and its validation record. */
export interface FittedModel {
  train_rows: number;
  global_log: number;
  global_multiple: number;
  beta: Partial<Record<TermName, number>>;
  selected_terms: TermName[];
  trials: TermTrial[];
  loo_rmse: number;
  wf_rmse: number;
  resid_sd: number;
  category_multiples: { category: string; n: number; multiple: number }[];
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
  implied_value_usd: number;
  value_low_usd: number;
  value_high_usd: number;
  odds: number;
  verdict: 'FARM' | 'WATCH' | 'SKIP';
  net_per_hour_usd: number;
  expected_reward_usd: number;
  campaign_cost_usd: number;
  campaign_hours: number;
  model: {
    category_multiple: number;
    size_multiplier: number;
  };
  farm_steps: string[];
}

/** The dashboard's view of one board row, farm plan included. */
export interface RadarRow extends Omit<BoardRow, 'mcap_usd' | 'gecko_id' | 'symbol' | 'token_status'> {}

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

/** How the snapshot's every protocol is accounted for. */
export interface Lanes {
  total: number;
  ranked: number;
  live: number;
  set_aside: number;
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
  watch_count: number;
  model: FittedModel;
  assumptions: string[];
  rows: RadarRow[];
  live: LiveRow[];
  live_size: number;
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
 * name, version marker), applied at every size.
 */
export function setAsideReason(p: SnapshotProtocol): string | null {
  if (p.category !== null && PRODUCT_CATEGORIES.has(p.category)) return `${p.category} product`;
  if (WRAPPED_WORD.test(p.name)) return 'wrapped or staked product';
  for (const ex of EXCHANGE_PREFIXES) if (p.name === ex || p.name.startsWith(`${ex} `)) return 'exchange product';
  if (VERSIONED.test(p.name)) return 'versioned pool of another protocol';
  return null;
}

/** Whether the board may rank a protocol: pre-token and not a set-aside product. */
export function isRankable(p: SnapshotProtocol): boolean {
  return isPreToken(p) && setAsideReason(p) === null;
}

// ---------------------------------------------------------------------------
// The value model: a shrunk category mean plus the adjustment terms two blind
// tests vote to keep. Fitting is ordinary least squares on the residuals,
// solved exactly; validation refits from scratch for every held-out row.
// ---------------------------------------------------------------------------

interface TrainRow {
  p: SnapshotProtocol;
  y: number;
  age: number | null;
}

interface Fit {
  globalLog: number;
  catLog: Map<string, number>;
  beta: Partial<Record<TermName, number>>;
  meanLogTvl: number;
  meanLogAge: number;
}

const catKey = (p: SnapshotProtocol): string => p.category ?? '(no category)';

function features(fit: Fit, p: SnapshotProtocol, age: number | null): Record<TermName, number> {
  const growthRaw = p.change_7d === null || !Number.isFinite(p.change_7d) ? 0 : Math.min(100, Math.max(-50, p.change_7d));
  return {
    size: Math.log(Math.max(1, p.tvl_usd)) - fit.meanLogTvl,
    growth: growthRaw / 50,
    age: age === null ? 0 : Math.log(age + 30) - fit.meanLogAge,
  };
}

/** Solve a small linear system by Gaussian elimination; null when it is singular. */
function solve(a: number[][], b: number[]): number[] | null {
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

/** Fit the value model on `rows` with the given adjustment terms. */
function fitModel(rows: TrainRow[], terms: TermName[]): Fit {
  const globalLog = rows.reduce((s, r) => s + r.y, 0) / rows.length;
  const sums = new Map<string, { sum: number; n: number }>();
  for (const r of rows) {
    const k = catKey(r.p);
    const e = sums.get(k) ?? { sum: 0, n: 0 };
    e.sum += r.y;
    e.n += 1;
    sums.set(k, e);
  }
  const catLog = new Map<string, number>();
  for (const [k, e] of sums) catLog.set(k, (e.sum + CATEGORY_SHRINK * globalLog) / (e.n + CATEGORY_SHRINK));
  const meanLogTvl = rows.reduce((s, r) => s + Math.log(Math.max(1, r.p.tvl_usd)), 0) / rows.length;
  const knownAges = rows.filter((r) => r.age !== null);
  const meanLogAge = knownAges.length > 0 ? knownAges.reduce((s, r) => s + Math.log(r.age! + 30), 0) / knownAges.length : 0;
  const fit: Fit = { globalLog, catLog, beta: {}, meanLogTvl, meanLogAge };
  if (terms.length > 0) {
    const k = terms.length;
    const xtx: number[][] = Array.from({ length: k }, () => new Array<number>(k).fill(0));
    const xty: number[] = new Array<number>(k).fill(0);
    for (const r of rows) {
      const f = features(fit, r.p, r.age);
      const resid = r.y - (catLog.get(catKey(r.p)) ?? globalLog);
      terms.forEach((t, i) => {
        xty[i]! += f[t] * resid;
        terms.forEach((u, j) => {
          xtx[i]![j]! += f[t] * f[u];
        });
      });
    }
    const beta = solve(xtx, xty);
    if (beta !== null) terms.forEach((t, i) => (fit.beta[t] = beta[i]!));
  }
  return fit;
}

/** The fitted log of mcap/TVL for one protocol under `fit`. */
function predictLog(fit: Fit, p: SnapshotProtocol, age: number | null): number {
  const f = features(fit, p, age);
  let v = fit.catLog.get(catKey(p)) ?? fit.globalLog;
  for (const t of ALL_TERMS) if (fit.beta[t] !== undefined) v += fit.beta[t]! * f[t];
  return v;
}

const rmse = (errs: number[]): number => Math.sqrt(errs.reduce((s, e) => s + e * e, 0) / errs.length);
const round3 = (n: number): number => Math.round(n * 1000) / 1000;

/** Leave-one-out error of a term set: refit without each row in turn and score that row. */
function looRmse(rows: TrainRow[], terms: TermName[]): number {
  const errs: number[] = [];
  for (let i = 0; i < rows.length; i++) {
    const fit = fitModel(rows.filter((_, j) => j !== i), terms);
    errs.push(rows[i]!.y - predictLog(fit, rows[i]!.p, rows[i]!.age));
  }
  return rmse(errs);
}

/** Walk-forward error: fit the earlier-listed half of the traded set, score the later half. */
function wfRmse(rows: TrainRow[], terms: TermName[]): number {
  const dated = rows
    .filter((r) => r.p.listed_at !== null)
    .sort((a, b) => (a.p.listed_at! < b.p.listed_at! ? -1 : a.p.listed_at! > b.p.listed_at! ? 1 : a.p.slug < b.p.slug ? -1 : 1));
  const half = Math.floor(dated.length / 2);
  if (half < 8 || dated.length - half < 8) return Number.POSITIVE_INFINITY;
  const fit = fitModel(dated.slice(0, half), terms);
  return rmse(dated.slice(half).map((r) => r.y - predictLog(fit, r.p, r.age)));
}

/**
 * Fit the value model on the snapshot's traded protocols (market cap recorded and positive) and
 * select its adjustment terms: a term joins only when it lowers BOTH held-out errors, the
 * leave-one-out and the walk-forward, against the model without it. Every trial is recorded.
 */
export function fitValueModel(snapshot: Snapshot): { fit: Fit; report: FittedModel } {
  const rows: TrainRow[] = snapshot.protocols
    .filter((p) => p.mcap_usd !== null && p.mcap_usd > 0 && p.tvl_usd > 0)
    .map((p) => ({ p, y: Math.log(p.mcap_usd! / p.tvl_usd), age: ageDays(snapshot.as_of, p.listed_at) }));
  const trials: TermTrial[] = [];
  let selected: TermName[] = [];
  let best = { loo: looRmse(rows, []), wf: wfRmse(rows, []) };
  trials.push({ terms: 'category base', loo_rmse: round3(best.loo), wf_rmse: round3(best.wf), kept: true });
  for (let round = 0; round < 2; round++) {
    let winner: { term: TermName; loo: number; wf: number } | null = null;
    for (const term of ALL_TERMS) {
      if (selected.includes(term)) continue;
      const trialTerms = [...selected, term];
      const loo = looRmse(rows, trialTerms);
      const wf = wfRmse(rows, trialTerms);
      const kept = loo < best.loo - 1e-9 && wf < best.wf - 1e-9;
      trials.push({ terms: trialTerms.join(' + '), loo_rmse: round3(loo), wf_rmse: round3(wf), kept });
      if (kept && (winner === null || loo < winner.loo)) winner = { term, loo, wf };
    }
    if (winner === null) break;
    selected = [...selected, winner.term];
    best = { loo: winner.loo, wf: winner.wf };
  }
  const fit = fitModel(rows, selected);
  const residSd = rmse(rows.map((r) => r.y - predictLog(fit, r.p, r.age)));
  const catN = new Map<string, number>();
  for (const r of rows) catN.set(catKey(r.p), (catN.get(catKey(r.p)) ?? 0) + 1);
  const category_multiples = [...fit.catLog.entries()]
    .map(([category, log]) => ({ category, n: catN.get(category) ?? 0, multiple: Math.round(Math.exp(log) * 1000) / 1000 }))
    .sort((a, b) => b.n - a.n || (a.category < b.category ? -1 : 1));
  return {
    fit,
    report: {
      train_rows: rows.length,
      global_log: round3(fit.globalLog),
      global_multiple: Math.round(Math.exp(fit.globalLog) * 1000) / 1000,
      beta: Object.fromEntries(Object.entries(fit.beta).map(([k, v]) => [k, round3(v!)])),
      selected_terms: selected,
      trials,
      loo_rmse: round3(best.loo),
      wf_rmse: round3(best.wf),
      resid_sd: round3(residSd),
      category_multiples,
    },
  };
}

// ---------------------------------------------------------------------------
// The odds model: token odds from the peers' record.
// ---------------------------------------------------------------------------

/** The age band a protocol's token odds are read from. */
export function ageBand(age: number | null): string {
  if (age === null) return 'unknown age';
  if (age < 365) return 'under 1y';
  if (age < 730) return '1-2y';
  if (age < 1460) return '2-4y';
  return '4y+';
}

interface OddsModel {
  global: number;
  byCategory: Map<string, number>;
  byBand: Map<string, number>;
}

/** Fit the odds model on every protocol in the snapshot: who carries a token record, by peers. */
export function fitOdds(snapshot: Snapshot): OddsModel {
  const all = snapshot.protocols;
  const global = all.filter(hasTokenRecord).length / all.length;
  const tally = (key: (p: SnapshotProtocol) => string, shrink: number): Map<string, number> => {
    const m = new Map<string, { n: number; t: number }>();
    for (const p of all) {
      const e = m.get(key(p)) ?? { n: 0, t: 0 };
      e.n += 1;
      if (hasTokenRecord(p)) e.t += 1;
      m.set(key(p), e);
    }
    return new Map([...m.entries()].map(([k, e]) => [k, (e.t + shrink * global) / (e.n + shrink)]));
  };
  return {
    global,
    byCategory: tally((p) => catKey(p), ODDS_CAT_SHRINK),
    byBand: tally((p) => ageBand(ageDays(snapshot.as_of, p.listed_at)), ODDS_BAND_SHRINK),
  };
}

/** One protocol's token odds: its category's record, its age band's record and the global rate. */
export function tokenOdds(model: OddsModel, p: SnapshotProtocol, age: number | null): number {
  const cat = model.byCategory.get(catKey(p)) ?? model.global;
  const band = model.byBand.get(ageBand(age)) ?? model.global;
  return Math.min(0.97, Math.max(0.03, 0.55 * cat + 0.3 * band + 0.15 * model.global));
}

// ---------------------------------------------------------------------------
// Farm campaigns: capital, time, cost, and the verdict the arithmetic gives.
// ---------------------------------------------------------------------------

/** How much capital one farm position needs, from the protocol's own TVL. */
function capitalFor(tvl: number): number {
  if (tvl >= 5_000_000_000) return 250;
  if (tvl >= 1_000_000_000) return 150;
  if (tvl >= 100_000_000) return 100;
  return 50;
}

/** How long to hold, from the protocol's age: younger protocols get a longer qualifying window. */
function holdDaysFor(age: number | null): number {
  if (age === null) return 30;
  if (age < 180) return 60;
  if (age < 365) return 45;
  return 30;
}

/** Gas for one on-chain action on a chain, as the page states it. */
function gasFor(chain: string | null): number {
  if (chain === 'Ethereum') return 8;
  if (chain === 'Solana') return 0.6;
  return 1.5;
}

/** A campaign's full costing: the verdict and every figure behind it. */
export interface Campaign {
  capital: number;
  hold_days: number;
  weeks: number;
  hours: number;
  gas_cost: number;
  opportunity_cost: number;
  cost_usd: number;
  share: number;
  expected_usd: number;
  net_per_hour: number;
  verdict: 'FARM' | 'WATCH' | 'SKIP';
}

/** Cost one wallet's campaign on a protocol and give the verdict the numbers earn. */
export function campaign(p: SnapshotProtocol, age: number | null, odds: number, implied: number): Campaign {
  const capital = capitalFor(p.tvl_usd);
  const hold = holdDaysFor(age);
  const weeks = Math.ceil(hold / 7);
  const hours = 0.5 + weeks * (10 / 60) + 0.25;
  const gas_cost = gasFor(p.chains[0] ?? null) * (weeks + 2);
  const opportunity_cost = capital * 0.05 * (hold / 365);
  const cost_usd = gas_cost + opportunity_cost;
  const share = capital / (capital + RIVAL_TVL_SHARE * p.tvl_usd);
  const expected_usd = odds * implied * COMMUNITY_SHARE * share;
  const net_per_hour = (expected_usd - cost_usd) / hours;
  const verdict = net_per_hour >= FARM_NET_PER_HOUR ? 'FARM' : net_per_hour >= WATCH_NET_PER_HOUR ? 'WATCH' : 'SKIP';
  return { capital, hold_days: hold, weeks, hours, gas_cost, opportunity_cost, cost_usd, share, expected_usd, net_per_hour, verdict };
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

const round2 = (n: number): number => Math.round(n * 100) / 100;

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
export function farmSteps(p: SnapshotProtocol, age: number | null, odds: number, implied: number, camp: Campaign): FarmStep[] {
  const chain = chainOf(p);
  const gas = gasFor(p.chains[0] ?? null);
  return [
    {
      text: `Use a fresh wallet that holds only the funds you plan to farm, and keep its seed phrase offline.`,
      cost: `under $${Math.max(3, Math.ceil(gas))} of gas for the first transaction`,
      time: '5 minutes',
    },
    {
      text: actionFor(p, camp.capital, chain),
      cost: `$${camp.capital} of capital and about $${Math.ceil(gas * 2)} of gas`,
      time: '15 minutes to set up',
    },
    {
      text: `Make one qualifying action each week, such as a deposit, a borrow, a swap or a vote.`,
      cost: `about $${gas} of gas a week, $${Math.round(camp.gas_cost)} over the campaign`,
      time: `10 minutes a week for ${camp.weeks} weeks`,
    },
    {
      text: `Hold the position for at least ${camp.hold_days} days so the activity is counted in more than one snapshot.`,
      cost: `the $${camp.capital} stays in the position, about $${round2(camp.opportunity_cost)} of foregone yield`,
      time: `${camp.hold_days} days`,
    },
    {
      text: `Before you withdraw, open the protocol's own points or rewards page and claim only from the link it publishes.`,
      cost: 'no fee to check, and never pay to claim',
      time: '10 minutes',
    },
    {
      text:
        `The radar's verdict: ${camp.verdict}. Expected ${fmtUsd(camp.expected_usd)} back = ${Math.round(odds * 100)}% token odds x ${fmtUsd(implied)} implied value x 5% community share x your $${camp.capital} against ${fmtUsd(RIVAL_TVL_SHARE * p.tvl_usd)} of rival farm capital; ` +
        `against ${fmtUsd(camp.cost_usd)} of costs and ${camp.hours.toFixed(1)} hours that is ${camp.net_per_hour < 0 ? '-' : ''}$${Math.abs(camp.net_per_hour).toFixed(2)} an hour, net.`,
      cost: `${fmtUsd(camp.cost_usd)} all-in`,
      time: `${camp.hours.toFixed(1)} hours of work over ${camp.hold_days} days`,
    },
  ];
}

// ---------------------------------------------------------------------------
// The board and the dashboard's data.
// ---------------------------------------------------------------------------

/** The protocols the board ranks, strongest first, with ranks 1..n. */
export function buildBoard(snapshot: Snapshot, fit: Fit, oddsModel: OddsModel, loo: number): BoardRow[] {
  const watch = new Set(snapshot.watchlist);
  const scored = snapshot.protocols.filter(isRankable).map((p) => {
    const age = ageDays(snapshot.as_of, p.listed_at);
    const log = predictLog(fit, p, age);
    const implied = Math.max(1, Math.round(p.tvl_usd * Math.exp(log)));
    const odds = tokenOdds(oddsModel, p, age);
    const camp = campaign(p, age, odds, implied);
    const f = features(fit, p, age);
    return { p, age, implied, odds, camp, log, f };
  });
  scored.sort((a, b) => b.implied - a.implied || (a.p.slug < b.p.slug ? -1 : a.p.slug > b.p.slug ? 1 : 0));
  return scored.map((s, i) => ({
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
    watchlist: watch.has(s.p.slug),
    implied_value_usd: s.implied,
    value_low_usd: Math.max(1, Math.round(s.p.tvl_usd * Math.exp(s.log - loo))),
    value_high_usd: Math.round(s.p.tvl_usd * Math.exp(s.log + loo)),
    odds: Math.round(s.odds * 1000) / 1000,
    verdict: s.camp.verdict,
    net_per_hour_usd: round2(s.camp.net_per_hour),
    expected_reward_usd: Math.round(s.camp.expected_usd),
    campaign_cost_usd: round2(s.camp.cost_usd),
    campaign_hours: round2(s.camp.hours),
    model: {
      category_multiple: Math.round(Math.exp(fit.catLog.get(catKey(s.p)) ?? fit.globalLog) * 1000) / 1000,
      size_multiplier: fit.beta.size === undefined ? 1 : Math.round(Math.exp(fit.beta.size * s.f.size) * 1000) / 1000,
    },
    farm_steps: farmSteps(s.p, s.age, s.odds, s.implied, s.camp).map(stepText),
  }));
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
  const { fit, report } = fitValueModel(snapshot);
  const oddsModel = fitOdds(snapshot);
  const board = buildBoard(snapshot, fit, oddsModel, report.loo_rmse);
  const live = liveRows(snapshot);
  const liveTotal = snapshot.protocols.filter((p) => !isPreToken(p)).length;
  const setAside = snapshot.protocols.filter((p) => isPreToken(p) && !isRankable(p)).length;
  const radar: RadarData = {
    as_of: snapshot.as_of,
    source: snapshot.source,
    floor_usd: snapshot.floor_usd,
    model_version: MODEL_VERSION,
    lanes: { total: snapshot.protocols.length, ranked: board.length, live: liveTotal, set_aside: setAside },
    watchlist_size: snapshot.watchlist.length,
    board_size: board.length,
    farm_count: board.filter((r) => r.verdict === 'FARM').length,
    watch_count: board.filter((r) => r.verdict === 'WATCH').length,
    model: report,
    assumptions: [
      `Value terms are kept only when they lower both held-out errors (leave-one-out and walk-forward) on the ${report.train_rows} traded protocols; the category base is shrunk toward the global mean with a pseudo-count of ${CATEGORY_SHRINK}.`,
      `Token odds blend the category's token record (55%), the age band's (30%) and the global rate (15%), each shrunk toward the global rate; a token record is a CoinGecko id or a symbol in the snapshot.`,
      `A launch is priced as giving 5% of its implied value to early users; rival farming capital is put at 2% of TVL; capital costs 5% a year while it is held.`,
      `Verdicts: FARM at $7.50 or more net per hour of work, WATCH at $1.50 or more, SKIP below that. Gas is priced per action at $8 on Ethereum, $0.60 on Solana and $1.50 elsewhere.`,
    ],
    rows: board.map(({ mcap_usd, gecko_id, symbol, token_status, ...rest }) => rest),
    live,
    live_size: liveTotal,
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
  }
  return null;
}

/** A compact data.js: the dashboard's whole dataset as one script, no fetch and no network. */
export function dataScript(radar: RadarData): string {
  return `window.RADAR=${JSON.stringify(radar)};\n`;
}
