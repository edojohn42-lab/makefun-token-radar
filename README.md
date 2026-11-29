# makefun-token-radar v2

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/edojohn42-lab/makefun-token-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/edojohn42-lab/makefun-token-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

Launch Radar v2 — a token launch radar over 758 protocols, all accounted
for in named lanes: 198 ranked (40 watchlist, 138 early below the floor,
20 off-list above it), 416 live tokens set apart, 144 products set aside.

What changed against v1:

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
