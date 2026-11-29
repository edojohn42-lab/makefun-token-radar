# How Launch Radar v4 is fitted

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

A logistic regression (`fitOddsModel`) fitted by iteratively reweighted
least squares with a ridge penalty of 3 on every coefficient but the
intercept (`ODDS_RIDGE`). v4 fits it on a screened peer record, the way
the board's leaders table theirs: the 383 protocols with a known listing
date that pass the board's own product screen, 192 of them with a token
record (a 50% base rate). A bridge, an exchange or a wrapped or versioned
product of a token that already trades is not a launch and is no peer of
one; v3 fitted on all 758 protocols, those records included. Undated
protocols are still scored and ranked — they are not peers.

Candidates: log age listed, the shrunk category token share, log TVL,
growth, log chain count, an unknown-age flag, and age-band steps at 1, 2
and 3 years. The steps exist because the record behind the odds is a
staircase, not a slope — the peers record tokens at 31% under one year,
39% at 1–2 years, 63% at 2–3 years and 86% past three — and a single
log-age slope cannot price the steps. A term joins only when it cuts the
Brier score by at least 0.002 in BOTH a 10-fold split and a walk-forward
split. On this snapshot the tests keep log age, the 1–2y step, log size
and growth: walk-forward Brier 0.215 against a base rate of 0.352
(v3's fit on all protocols: 0.224 against 0.321), 10-fold 0.205 against
0.251. Category shares are always computed from the training rows alone.
Odds are clamped to 3–97%.

The model also states its call. The decision threshold — the odds at
which a protocol is called likely to record a token — is fitted on the
earlier-listed half of the peers alone, out-of-fold, and comes out at
0.65. At that threshold the model calls 68% of the later-listed peers
right (a plain 50% call: 66%; the base rate's call: 32%). v3 reported
its accuracy at an unstated 50% convention and got 64%.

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

v4 prices every campaign at one flat deposit of $150, the leaders'
convention; v3 tiered the deposit by TVL ($50–$250). The convention is
most of the count: tripling the deposit on the board's many sub-$100M
rows triples the wallet's share against rival capital while the gas
bill does not move, so more rows clear the same $25 bar. On this board:
44 FARM, 126 MARGINAL, 28 SKIP (the same model at v3's tiered deposits:
3 FARM, 142 MARGINAL, 53 SKIP; v3 itself: 6/139/53). The deposit control
on the board re-prices every verdict from the same arithmetic
(`repriceVerdict`).

## Integrity — checked in the browser

The strip under the header is recomputed by `app.js` from the rows it
shows: the row count against `board.json`, ranks 1–N in order with
implied values never rising, the implied total, the FNV-1a checksum of
the board (`boardChecksum`, the same function `main.ts` uses), watchlist
coverage, and the lane sum. The accounting ledger puts all 758 snapshot
protocols in exactly one named group.
