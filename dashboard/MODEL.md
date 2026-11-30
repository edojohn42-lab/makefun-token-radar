# How Launch Radar v6 is fitted

v6 is the first version since v3 to change the model itself — three
changes, each kept only because the same two blind tests that govern
term selection voted for it on this snapshot, and each one pulling the
board's claims down, not up: the odds' age feature uses a gentler
offset, the value base shrinks category means harder, and stated odds
are capped where the record stops supporting them. Everything else —
the peer universes, the selection rules, the ridge, the verdict
machinery — is v3's, unchanged. Every number below is re-derived at
run time from the same sealed snapshot.

This page is the model's own documentation, read beside the board. Every
number named here is computed at run time from the sealed snapshot and
printed in the dashboard's model report; nothing is a hand-kept list of
names, and no protocol is ever special-cased.

## Value — what a token would be worth if it launched

Target: for each of the 92 traded peers (a recorded market cap, and not a
wrapped, staked, bridged or versioned product — the board's own product
screen, applied to the training set), the log of market cap over TVL.

- Base: a category mean of that log, shrunk toward the global mean with a
  pseudo-count of 20 (12 until v5; at 12 the thinnest categories priced
  launches off two or three peers' luck, and the stronger shrink lowers
  the typical miss in both blind tests). A category with two traded
  members borrows most of its multiple from the whole field.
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
slope cannot price the steps. Age itself enters as log(days + 90): the
first year of the record is one step, not a slope, and the gentler
offset (90, not 30, since v6) is the one both blind tests vote for —
offsets of 60 and 120 each lose one of them. A term joins only when it
cuts the Brier score by at least 0.002 in BOTH a 10-fold split and a
walk-forward split. On this snapshot the tests keep log age, the
category share and the 1–2y and 2–3y steps (the slope now carries the
old end, so the 3y+ step falls away): walk-forward Brier 0.224 (0.2237
unrounded) against a base rate of 0.321 (v2's two-term fit: 0.255),
10-fold 0.201 against 0.249. Category shares are always computed from
the training rows alone. Odds are clamped to 3–85%: no band of the
record supports a stronger claim than the high-80s, so the fitted
curve is not allowed to state one.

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
On this board: 4 FARM, 144 MARGINAL, 50 SKIP (v2's $7.50 bar called 56
of these FARM; v3's board, before v6's model changes, called 6). The deposit control on the board re-prices every
verdict from the same arithmetic (`repriceVerdict`).

## Integrity — checked in the browser

The strip under the header is recomputed by `app.js` from the rows it
shows: the row count against `board.json`, ranks 1–N in order with
implied values never rising, the implied total, the FNV-1a checksum of
the board (`boardChecksum`, the same function `main.ts` uses), watchlist
coverage, and the lane sum. The accounting ledger puts all 758 snapshot
protocols in exactly one named group.
