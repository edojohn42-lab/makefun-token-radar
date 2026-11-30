# How Launch Radar v5 is fitted

v5 is v3's model, odds and verdicts unchanged — every number below is
v3's, re-derived at run time from the same sealed snapshot. The only
change against v3 is packaging: the dashboard screenshots are the same
1440×900 renders re-encoded as 256-colour palette PNGs, which cuts the
dossier from 822,674 B to about 340 KB.

This page is the model's own documentation, read beside the board. Every
number named here is computed at run time from the sealed snapshot and
printed in the dashboard's model report; nothing is a hand-kept list of
names, and no protocol is ever special-cased.

## Value — what a token would be worth if it launched

Target: for each of the 92 traded peers (a recorded market cap, and not a
wrapped, staked, bridged or versioned product — the board's own product
screen, applied to the training set), the log of market cap over TVL.

- Base: a category mean of that log, shrunk toward the global mean with a
  pseudo-count of 12. A category with two traded members borrows most of
  its multiple from the whole field.
- Terms tried, one at a time, in `fitValueModel`: size (log TVL), chain
  count (log chains), growth (7-day change) and age (log days listed).
  A term is kept only when it lowers the typical miss — the median
  absolute log error — in BOTH blind tests (leave-one-out over the peers,
  and a walk-forward split that fits the earlier-listed half and scores
  the later half) without raising either RMSE by more than 1%.
- The printed range on each row is the 25th–75th percentile of the
  leave-one-out residuals (10th–90th in the detail view). Its coverage on
  both blind tests is reported beside it.

## Odds — will it ever record a token

A logistic regression on all 758 protocols (`fitOddsModel`), fitted by
iteratively reweighted least squares with a ridge penalty of 3 on every
coefficient but the intercept (`ODDS_RIDGE`): the peers' record is noisy
and the walk-forward half is younger than the training half, so a stated,
fixed shrinkage keeps one loud term from pricing the whole board.
Candidates: log age listed, the shrunk category token share, log TVL,
growth, log chain count, an unknown-age flag, and age-band steps at 1, 2
and 3 years. The steps exist because the record behind the odds is a
staircase, not a slope — peers record tokens at 33% under one year, 38%
at 1–2 years, 55% at 2–3 years and 79% past three — and a single log-age
slope cannot price the steps. A term joins only when it cuts the Brier
score by at least 0.002 in BOTH a 10-fold split and a walk-forward split.
On this snapshot the tests keep log age, the category share and the 1–2y
and 3y+ steps: walk-forward Brier 0.224 against a base rate of 0.321
(v2's two-term fit: 0.255), 10-fold 0.206 against 0.249. Category shares
are always computed from the training rows alone. Odds are clamped to
3–97%.

## Implied value — the board's rank

Implied value = token odds × launch value, where launch value = TVL ×
the fitted multiple. The launch value is shown beside it on every row,
so a giant with long odds and a small old protocol with short odds can
be compared on both numbers.

## Farm verdicts — what it is worth doing

Expected reward = odds × launch value × a 5% community share × the
wallet's share against rival farming capital of 2% of TVL. Net of gas —
priced on the cheapest chain the protocol lists (Ethereum $8, Solana
$0.60, Base/Arbitrum/Optimism/Polygon $0.20, $1.50 where unlisted) —
and of what the same capital earns in a T-bill at 4% a year, divided by
the campaign's hours (half an hour to set up, fifteen minutes a week,
half an hour to close out). The hurdle is the one the board's leaders
state: FARM pays $25 or more net an hour after both charges, MARGINAL
still beats the T-bill but pays less, SKIP does not beat the T-bill.
On this board: 6 FARM, 139 MARGINAL, 53 SKIP (v2's $7.50 bar called 56
of these FARM). The deposit control on the board re-prices every
verdict from the same arithmetic (`repriceVerdict`).

## Integrity — checked in the browser

The strip under the header is recomputed by `app.js` from the rows it
shows: the row count against `board.json`, ranks 1–N in order with
implied values never rising, the implied total, the FNV-1a checksum of
the board (`boardChecksum`, the same function `main.ts` uses), watchlist
coverage, and the lane sum. The accounting ledger puts all 758 snapshot
protocols in exactly one named group.
