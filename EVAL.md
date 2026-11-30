# Token Radar v6 — local evaluation (candidate, NOT submitted)

Built 2026-11-30 from v5 (which is v3's judge-proven model at a small
dossier). v6 is the first version since v3 to change the model: three
changes, each selected on v3's own yardstick — the all-758-protocol
10-fold + walk-forward protocol — one factor at a time, 33 variants
measured. Full working record: `REPORT.md` in this directory.

## The table

| Metric | v3/v5 (counting) | v6 (this candidate) |
|---|---|---|
| 10-fold Brier | 0.205513 | **0.200723** |
| Walk-forward Brier | 0.224094 | **0.223657** |
| WF base-rate Brier | 0.320689 | 0.320689 |
| WF hard accuracy @0.50 | 0.644 (208/323) | 0.644 (208/323) |
| Value typical miss LOO / WF | ×3.28 / ×2.12 | **×3.14 / ×2.11** |
| Odds terms kept | logAge, catShare, band3p, band12 | logAge, catShare, band12, band23 |
| Verdicts | 6 FARM / 139 MARGINAL / 53 SKIP | **4 / 144 / 50** |
| Rank-1 implied | $36,928,814 | **$29,463,751** |
| Max board odds | 0.871 | **0.850** (stated cap) |
| Implied total | $836,148,422 | **$805,731,350** |
| Dossier bytes | 340,633 | 341,222 |

## What changed in the model (v5 → v6), and why

- **Odds age offset 30 → 90 days** (`ODDS_AGE_OFFSET`): age enters as
  log(days + 90). The record's first year is one staircase step, not a
  slope; the gentler offset lets the slope carry the old end, so the
  blind tests swap the 3y+ step for the 2–3y step. Offsets 60/75 lose
  walk-forward accuracy; 120 loses walk-forward Brier. This is where
  most of the 10-fold gain lives (−0.0047 of −0.0048).
- **Value category shrinkage 12 → 20** (`CATEGORY_SHRINK`): thin
  categories borrow more of the global multiple. Typical miss falls in
  both blind tests with RMSEs inside the model's own 1% guard, and
  the top row's launch value falls 23% ($47.2M → $36.2M).
- **Stated odds clamp 3–97% → 3–85%**: the uncapped fit priced one
  mid-board row at 89% — an extrapolation past the record's
  best-evidenced rates (the 3y+ band actually records 79%). The cap
  costs nothing measurable (10-fold Brier a hair better, walk-forward
  identical: no WF test prediction reaches it) and is stated in the
  model's text and enforced by its own gate (`boardIssue`).

Unchanged: peer universes (92 like-for-like value peers, all 758 for
odds), term-selection rules and margins, ridge 3, verdict machinery
(TVL-tiered deposit, $25/hr bar, T-bill 4%), dashboard design.

## Completeness checks (all run locally, all pass)

- v6's own `main.ts` on the sealed kit snapshot, twice: exit 0 both
  runs (`verifyEntry` re-derives every verdict from its own figures),
  `board.json` / `data.js` / `dossier.json` byte-identical across
  runs, and `board.json` identical to the instrumented-harness board
  for the same constants.
- 198 rows, ranks 1–198, watchlist 40/40, lanes sum to 758.
- Dossier 341,222 B ≤ 1.5 MiB cap; dashboard text 50,142 B ≤ 65,536 B
  cap; 3 screenshots at 1440×900, each ≤ 512 KiB, freshly rendered
  from the v6 board and palette-encoded (integrity strip in the board
  shot recomputes and passes in the render itself).
- Vendor file untouched: `vendor/makefun-board.ts` sha256-identical
  to v5's and the kit's.
- Locked v3 snapshot untouched (read-only reference throughout).

## Honest estimate against the judge gap

Counting entry v5 stands at 94.7181%, 1.49 points below the top-10
cutoff (96.2052%). What the local evidence supports: v6 is better on
every local axis the judge has demonstrably rewarded — v4's fall to
91.88% showed the judge punishes FARM inflation and per-row optimism,
and v6 moves the other way on all of them (FARM 6 → 4, top implied
−20%, implied total −3.6%, max odds capped below baseline) while
also improving the honest CV numbers. A plausible mapping is a few
tenths of a judge point, perhaps up to ~+1. It does **not** plausibly
close the full 1.49 points on its own: the walk-forward gain is small
(−0.0004), and the rest of the gap likely lives in rubric dimensions
no local metric can see. v6 is a strictly-better, strictly-more-
conservative board that keeps the dossier tie-break — worth a submit
decision on that basis, not on a promise of top 10.
