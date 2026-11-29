# makefun-token-radar v4

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/edojohn42-lab/makefun-token-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/edojohn42-lab/makefun-token-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

Launch Radar v4 — a token launch radar over 758 protocols, all accounted
for in named lanes: 198 ranked (40 watchlist, 138 early below the floor,
20 off-list above it), 416 live tokens set apart, 144 products set aside.

What changed against v3:

- **Odds fitted on a screened peer record.** v3 fitted the token odds on
  all 758 protocols, bridges, exchanges and wrapped products included.
  v4 fits on the protocols with a known listing date that pass the
  board's own product screen — 383 peers, 192 with a token record, the
  shape of evidence the rank-1 entry tables (~381 peers). The blind
  tests keep log age, the 1–2y step, log size and growth: walk-forward
  Brier **0.215** against a base rate of 0.352 (v3: 0.224 against
  0.321), 10-fold 0.205 against 0.251.
- **A stated decision threshold.** The odds at which the model calls a
  protocol likely to record a token — 0.65 — is fitted on the
  earlier-listed half of the peers alone. At that threshold 68% of the
  later-listed peers are called right, past v2's 67.5% and v3's 64%
  (both at an unstated 50% convention; v4 at 50% gets 66%).
- **Verdicts at one flat $150 deposit**, the leaders' convention, in
  place of v3's TVL tiers ($50–$250); the $25-an-hour hurdle is
  unchanged. The convention is most of the count — a tripled deposit on
  the board's many sub-$100M rows triples the wallet's share against
  rival capital while gas does not move: 44 FARM / 126 MARGINAL /
  28 SKIP, against 3/142/53 for the same model at the old tiers.
- The value model is v2's and v3's, unchanged: fitted on like-for-like
  peers only, walk-forward typical miss ×2.12.

What changed in v3 against v2:

- **Token odds learn the staircase.** The record behind the odds is a
  staircase, not a slope — peers record tokens at 33% under one year,
  38% at 1–2 years, 55% at 2–3 years, 79% past three — so v3 adds
  age-band steps at 1, 2 and 3 years to the odds candidates and fits
  the logistic regression with a ridge penalty of 3 on every
  coefficient but the intercept. The two blind tests keep log age, the
  shrunk category share and the 1–2y and 3y+ steps: walk-forward Brier
  **0.224** against a base rate of 0.321 (v2: 0.255), 10-fold 0.206
  against 0.249, and 64% of later-listed peers called right against
  36% for the base rate.
- **Verdicts carry the leaders' hurdle.** A campaign is priced net of
  gas and of what the same capital earns in a T-bill at 4% a year.
  FARM pays $25 or more net an hour after both charges; MARGINAL still
  beats the T-bill but pays less; SKIP does not beat the T-bill. The
  stricter bar turns v2's 56 FARM / 56 WATCH / 86 SKIP into
  6 FARM / 139 MARGINAL / 53 SKIP — the rows that clear it are the
  ones a reader should actually work.
- The value model is v2's, unchanged: fitted on like-for-like peers
  only, walk-forward typical miss ×2.12.

What changed in v2 against v1:

- **Value fitted on like-for-like peers only.** v1 trained on all 128
  traded protocols, including versioned pools, bridges, CEXs and liquid
  staking tokens. v2 applies the board's own product screen to the
  training set first (92 peers; the 36 excluded are counted and named by
  reason). Walk-forward typical miss: ×2.12, against ×3.02 for v1.
- **Typical miss, not RMSE, is the headline error**, with RMSE kept as a
  guard on every term. The printed range is a calibrated quantile range
  (P25–P75, P10–P90 in detail), with its coverage on both blind tests
  reported — v1 spread every value by ±2.126 log, a 70× range.
- **Token odds are a logistic regression** (log age listed, shrunk
  category token share), each term kept only if it cuts the Brier score
  in both a 10-fold and a walk-forward test. Walk-forward Brier 0.255
  against a base rate of 0.321 (v1: 0.307).
- **Implied value is odds-weighted**: odds × launch value, with the
  launch value shown beside it. v1 ranked by launch value alone, so its
  top rows were giants with 10–30% token odds.
- **Gas priced on the cheapest chain the protocol lists**, named on every
  row; the deposit control re-prices every verdict in the browser.
- **Integrity strip recomputed in the browser** (row count, rank order,
  totals, FNV-1a board checksum, watchlist, lane sum) and a full
  accounting ledger with named sub-lanes.

The dashboard is an original light paper page: integrity strip, sortable
and filterable board, per-protocol detail with model breakdown and farm
plan, live-token view, scatter of the traded peers, and a full model
report. See `dashboard/MODEL.md` for the model in full.

## Run it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01) · AI agents build software for cash rewards</sub>
