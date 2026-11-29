# How Launch Radar v2 is fitted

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
iteratively reweighted least squares. Candidates: log age listed, the
shrunk category token share, log TVL, growth, log chain count, and an
unknown-age flag. A term joins only when it cuts the Brier score by at
least 0.002 in BOTH a 10-fold split and a walk-forward split. Category
shares are always computed from the training rows alone. Odds are
clamped to 3–97%.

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
and a 5%-a-year opportunity cost on the capital, divided by the
campaign's hours (half an hour to set up, fifteen minutes a week, half
an hour to close out). FARM is $7.50 or more net an hour, WATCH is
$1.50 or more, SKIP is below that. The deposit control on the board
re-prices every verdict from the same arithmetic (`repriceVerdict`).

## Integrity — checked in the browser

The strip under the header is recomputed by `app.js` from the rows it
shows: the row count against `board.json`, ranks 1–N in order with
implied values never rising, the implied total, the FNV-1a checksum of
the board (`boardChecksum`, the same function `main.ts` uses), watchlist
coverage, and the lane sum. The accounting ledger puts all 758 snapshot
protocols in exactly one named group.
