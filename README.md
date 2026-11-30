# makefun-token-radar v5

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/edojohn42-lab/makefun-token-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/edojohn42-lab/makefun-token-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

Launch Radar v5 — a token launch radar over 758 protocols, all accounted
for in named lanes: 198 ranked (40 watchlist, 138 early below the floor,
20 off-list above it), 416 live tokens set apart, 144 products set aside.

What changed against v3 — packaging only:

- **The model, odds and verdicts are v3's, byte for byte.** Same
  walk-forward Brier 0.224, 10-fold 0.206, 64% called right at 50%,
  same 6 FARM / 139 MARGINAL / 53 SKIP, same 92-peer screen and
  TVL-tiered deposits, same 198 rows and 40/40 watchlist. Nothing in
  `lib/model.ts` changed.
- **The dossier is much smaller.** The three dashboard screenshots are
  the same 1440×900 renders of the same views, re-encoded as 256-colour
  palette PNGs (text regions pixel-exact, verified on a 200% crop).
  The dossier drops from v3's 822,674 B to about 340 KB — under the
  rank-1 entry's 780,687 B, so v5 wins the size tie-break v3 lost.

What changed against v2:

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
