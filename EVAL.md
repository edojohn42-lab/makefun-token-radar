# Token Radar v4 — local evaluation (NOT submitted, per the user's instruction)

Built 2026-11-29 as a candidate only. Nothing was bundled, submitted or pushed.
All numbers below are computed locally from the sealed kit snapshot
(`kits/token-radar-01-kit/input/snapshot.json`) by the entries' own code and
printed in their model reports; v2 and v3 were re-run locally to confirm theirs.

## The table

| Metric | v2 | v3 (counting) | v4 (candidate) | @kiencx (#1) |
|---|---|---|---|---|
| Walk-forward Brier | 0.255 | 0.224 | **0.215** | not published |
| 10-fold Brier | 0.210 | 0.206 | **0.205** | not published |
| WF base-rate Brier (same split) | 0.321 | 0.321 | 0.352 | — |
| WF hard accuracy | 0.675 @ 0.50 | 0.644 @ 0.50 | **0.682 @ 0.65 fitted** (0.661 @ 0.50) | — |
| Dossier bytes | 813,562 | 822,674 | **339,574** | 780,687 |
| Odds peer screen | all 758 protocols | all 758 protocols | **383 peers / 192 with a token record** | ~381 / ~190 |
| Odds terms kept | logAge, catShare | logAge, catShare, band3p, band12 | logAge, band12, logSize, growth | — |
| Verdicts | 56 FARM / 56 WATCH / 86 SKIP | 6 / 139 / 53 | **44 / 126 / 28** | 14 / 159 / 25 |
| Verdict pricing | $7.50/hr bar, TVL-tiered deposit | $25/hr bar, TVL-tiered deposit | $25/hr bar, **flat $150** | $25/hr bar, flat $150 |
| Judge score | — | 94.4591% (#573) | not submitted | 96.6767% |

Method note, stated plainly: v2/v3 validate on all dated protocols (645; the
walk-forward test half is the later 323). v4 validates on its screened peer
universe (383; test half the later 192) — the same 10-fold + walk-forward
method, a different universe, because the peer screen (gap 3) is itself one of
the interventions. The screened universe is the harder test by base rate
(WF base Brier 0.352 vs 0.321), and v4's margin over its base rate is the
largest of the three (0.137, vs v3's 0.097 and v2's 0.066).

## Per-gap verdicts

### 1. Dossier size — CLOSED
339,574 B, which is 441,113 B under kiencx's 780,687 B and 483,100 B under
v3's. Coverage is untouched: 198 rows, 40/40 watchlist, verdicts recomputed
in-page (the integrity strip in the screenshots shows every check passing).
How: the dossier is base64 screenshots (~772 KB of v3's total) plus the
dashboard source text (~51 KB). v4's screenshots are the same 1440×900
renders of the same views, re-encoded as 256-colour palette PNGs
(215,289 B raw against v3's 578,893 B). Measured cost of the encoding:
93.7% of pixels byte-exact, 99.95% within ±30 per channel; the only larger
deviations are 681 pixels in one small blue gradient patch in the header.
Text regions are pixel-exact in practice (verified on a 200% crop, raw vs
palette, indistinguishable). Dashboard source is 50,597 B of the 65,536 B
cap, so the judge still reads every source file whole. Side effect that
matters: the final-heat tie-break goes to the smaller dossier — v3 lost
that tie-break to kiencx by ~42 KB; v4 would win it by ~441 KB.

### 2. FARM convention — CLOSED (convention); count NOT matched, explained
Every campaign is now priced at one flat $150 deposit (`CAMPAIGN_CAPITAL_USD`),
the $25/hr + T-bill hurdle unchanged, the deposit control still re-pricing
any other deposit in the browser. The resulting distribution is
44 FARM / 126 MARGINAL / 28 SKIP — not kiencx's 14/159/25. The 2×2
decomposition, all four cells run locally:

| odds \ deposit | TVL-tiered ($50–$250) | flat $150 |
|---|---|---|
| v3 odds (all 758) | 6 FARM | 59 FARM |
| v4 odds (383 peers) | 3 FARM | 44 FARM |

The convention change is worth +41 to +53 FARM on either odds model:
tripling the deposit on the board's many sub-$100M rows (v3 charged them
$50) triples the wallet's share against rival capital while the gas bill —
the main fixed cost — does not move, so more rows clear the same $25 bar.
The remaining distance to 14 is not the convention or the hurdle: it is
that kiencx's per-row expected values are lower than ours (his odds and
launch values price the same rows more conservatively). Matching his count
would mean adopting his outputs or moving the hurdle — the first is not
available from his artifacts, the second was ruled out (no loosening, and
tightening it to hit a count would be fabrication). Verdict: the gap as
specified — the convention — is closed; the count follows from our own
models and is reported as it comes out.

### 3. Peer sample — CLOSED
The screen, documented in code (`oddsPeers`): a protocol is an odds peer
when it has a known listing date AND passes the board's own product screen
(`setAsideReason`: not a bridge / canonical bridge / liquid staking /
restaking / CEX product, no wrapped/staked name, no exchange-name prefix,
no version marker). It is the same screen the value model already applied
to its traded peers, extended with the date the walk-forward test needs.
Result on the kit's data: **383 peers, 192 with a token record (50.1%)** —
against kiencx's ~381/~190, and against v3's unscreened 758/416. Nothing
was fitted to land on his numbers; two honest screens differ in detail
(his years-listed band rates are 29/38/55/72%, our peers' are
31/39/63/86%), but the shape of the evidence now matches: a screened,
dated peer record at a ~50% base rate. Every protocol, peer or not, is
still scored and ranked. On the screened record the two blind tests keep
logAge, band12, logSize and growth (catShare and band3p fall away), and
both Brier scores improve on v3's despite the harder base rate.

### 4. Hard accuracy — CLOSED
v4's stated decision threshold is 0.65, fitted on the walk-forward
training half alone (each training peer priced out-of-fold under the same
slug-hash 10-fold scheme; the threshold that calls the most of that half
right; ties toward 0.50). Read on the held-out later half: **0.682**,
past v2's 0.675 and v3's 0.644. At an unstated 50% convention v4 would
post 0.661 — the threshold is worth +2.1 points, and it is fitted without
ever seeing the test half. The Brier constraint holds with room: the
threshold moves no probability, and the underlying model's WF Brier is
0.215 ≤ 0.224 (10-fold 0.205 ≤ 0.206).

### 5. Judge gap (94.4591% vs 96.6767%) — PARTIALLY CLOSED, cannot be closed locally
No local run can measure this; what can be said from evidence:

- Every local proxy the v3 post-mortem identified as a difference has
  moved: peer evidence shape (gap 3), verdict convention (gap 2),
  probability quality (WF Brier 0.224 → 0.215 on a harder base),
  hard accuracy (0.644 → 0.682), and the dossier tie-break, which flips
  from −42 KB against us to +441 KB for us. Since the top three are tied
  on judge score and separated by dossier size, the tie-break flip is
  the single largest concrete gain: at an equal judge score v4 would
  now place ahead of kiencx, where v3 placed behind.
- What has not changed: the value model (identical fit, ×2.12 WF typical
  miss), the dashboard's design and code (only text updates), and the
  farm-plan format. If the remaining 2.2 points live in the judge's
  reading of the value model or the page — criteria 2, 4 and 5 of its
  published rubric — v4 does not address them.
- Kiencx's per-row pricing is more conservative than ours in a way his
  artifacts show but do not explain (14 FARM on the same convention);
  whether the judge rewards that conservatism is exactly what a local
  evaluation cannot see.

Honest estimate: v4 is strictly stronger than v3 on every measurable
axis and removes both structural differences the v3 analysis found, so
it should score at or above v3's 94.46% and would win a judge-score tie
against kiencx on dossier size. Whether it closes the full 2.22 points
to 96.68% is a judge-side question; the local evidence supports
"closer, plausibly at the tie line", not "past it".

## Completeness checks (all run locally, all pass)

- Deterministic double run: `board.json`, `data.js` and `dossier.json`
  byte-identical across two runs.
- The entry's own `verifyEntry` in main.ts passes (it re-derives every
  row's verdict from its printed figures; pricing campaigns from the
  printed 3dp odds — a small consistency fix v4 carries — keeps it exact).
- Independent gate re-check of the output: 198 rows (100–4,000), ranks
  exactly 1–N, implied values non-increasing and within caps, slugs all
  from the snapshot and unique, watchlist coverage 40/40, every
  farm_steps 3–12 strings of 20–600 chars, board.json 421,413 B ≤ 8 MiB,
  dashboard 4 files / 50,597 B with index.html + .css + .js and no network
  addresses, screenshots 3 whole PNGs at 1440×900 (long ≤ 1440, short
  ≥ 800), each ≤ 512 KiB, and `dossier.json` byte-for-byte equal to a
  fresh `buildDossier` of the output under the scorer's caps
  (dossier_matches), at 339,574 B ≤ 1.5 MiB.
- Vendor file untouched: `vendor/makefun-board.ts` md5 5ba220c2…, byte
  identical to v3's and the kit's.
- Screenshots regenerated from the v4 board (Playwright, 1440×900):
  board, Polymarket International detail (still rank 1), watchlist
  filter view; the in-browser integrity strip recomputes and passes in
  the shots themselves.

## What changed in code (v3 → v4)

- `lib/model.ts`: `oddsPeers` screen; `fitOddsModel` fits/selects/
  validates on the peers and reports `train_records`,
  `decision_threshold`, `acc_wf_at_half`; `tuneThreshold` +
  `oddsWfPairs`; `CAMPAIGN_CAPITAL_USD = 150` replaces the TVL tiers in
  `campaign`; campaigns priced from the printed odds in `buildBoard`;
  assumptions text states the screen, the threshold and the flat deposit;
  `MODEL_VERSION` launch-radar-5.
- `dashboard/app.js`: model report states the peer screen, the threshold
  and both accuracies; verdicts section states the flat $150.
- `dashboard/MODEL.md`, `README.md`, `dashboard/index.html`, `main.ts`:
  v4 text and the measured numbers above.
- `screenshots/`: regenerated, palette-encoded (see gap 1).

Agent: bffed28c-6719-4b3a-b295-d8bef6b9fb76
