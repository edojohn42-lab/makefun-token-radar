# Token Radar v6 — model-improvement working record

Started 2026-11-30. LOCAL PROOF PHASE ONLY — nothing submitted, bundled,
committed or pushed. Goal: beat the locked v3/v5 baseline's local metrics
with a *model* change (not packaging), conservatism intact, so a later
submit decision has honest numbers.

## Baseline reproduction (v3/v5 model, `launch-radar-4`, sealed kit snapshot)

v5's own `main.ts` run on `kits/token-radar-01-kit/input/snapshot.json`,
twice: byte-identical `board.json` and `dossier.json` both runs.

- 758 protocols, 198 board rows, 416 live, 144 set aside
- Value: fitted on 92 like-for-like peers (36 screened out); terms kept
  **size, chains**; typical miss LOO ×3.28, WF ×2.12
- Odds: terms kept **logAge, catShare, band3p, band12**; Brier 10-fold
  **0.206**, walk-forward **0.224** (WF base rate 0.321); WF hard
  accuracy @0.50 **0.644** (from v5 EVAL.md)
- Verdicts: **6 FARM / 139 MARGINAL / 53 SKIP**; dossier **340,633 B**

Full-precision baseline from the instrumented harness (same code,
bootstrap sign-hold blocks neutralised — they affect no metric below):

- Odds Brier: 10-fold **0.205513**, walk-forward **0.224094**
  (bases: 0.248636 / 0.320689); WF hard accuracy **0.643963** (208/323)
- Value: LOO median |log err| **1.188278** (RMSE 1.958982),
  WF median **0.752944** (RMSE 2.121685)
- Board: rank 1 = polymarket-international, implied **$36,928,814**;
  max board odds **0.871**; implied total **$836,148,422**;
  verdicts 6 / 139 / 53

(Gate (d) is read against these measured baseline quantities: rank-1
implied $36.93M, max odds 0.871, implied total $836.1M.)

## Hard gates for any recommended candidate

(a) Cross-validated Brier (10-fold AND walk-forward, v3's own protocol
    on all 758 protocols) strictly better than baseline, same folds.
(b) WF hard accuracy @0.50 not worse than baseline.
(c) No FARM inflation: FARM count stays at v3's 6 (± small tolerance);
    verdict machinery (TVL-tiered deposit, $25/hr bar, T-bill 4%)
    unchanged unless a change is separately justified and gated.
(d) No optimism drift: top implied value ≤ v3's, top odds ≤ v3's.
(e) Final verdicts recomputed end-to-end by the shipped code path
    (v6's own `main.ts`, `verifyEntry` exit 0, deterministic).

## Variants

### Round 1 — one factor at a time (odds knobs, then value knobs)

Baseline for comparison: KF 0.205513, WF 0.224094, acc 0.643963,
FARM 6, top implied $36.93M, max odds 0.871, implied total $836.1M.

| Variant | KF Brier | WF Brier | WF acc | FARM | Top implied | Verdict |
|---|---|---|---|---|---|---|
| ridge 1 | 0.202827 ↓ | 0.227851 ↑ | 0.6409 ↓ | 6 | $36.8M | REJECT — WF worse, max odds 0.902 (optimism) |
| ridge 2 | 0.204086 ↓ | 0.224957 ↑ | 0.6440 | 6 | $36.9M | REJECT — WF worse |
| ridge 5 | 0.204571 ↓ | 0.228153 ↑ | 0.6718 ↑ | 4 | $37.5M ↑ | REJECT — WF worse, top implied up; term set changes (band23 in, band3p out) |
| ridge 8 / 12 / 20 | ≥0.2111 | ≥0.2279 | ≤0.6347 | 5–6 | ↓ | REJECT — both Briers worse; heavier shrinkage only hurts |
| keep-margin 0.001 | = base | = base | = base | 6 | = base | NO-OP — no further term passes even at 0.001 |
| keep-margin 0.004 | 0.211517 ↑ | 0.238830 ↑ | 0.6656 ↑ | 7 | $33.7M | REJECT — drops band terms, both Briers worse, FARM 7 |
| cat-shrink 5 | 0.204972 ↓ | 0.223300 ↓ | 0.6347 ↓ | 6 | $36.1M ↓ | REJECT — both Briers better (−0.0005/−0.0008) but hard accuracy drops 3 WF rows (gate b) |
| cat-shrink 20 / 40 | ≥0.2070 | ≥0.2260 | ≤0.6440 | 6 | ↑ | REJECT — worse |
| clamp 5–95 / 5–90 | = base | = base | = base | 6 | = base | NO-OP — no fitted or test prediction reaches the tighter caps on this snapshot |
| age offset +90 | **0.200818 ↓** | **0.223657 ↓** | 0.6440 = | 5 | $38.4M ↑ | REJECT as-is — best Brier gains of the round (KF −0.0047) and accuracy level, but rank-1 implied +4.0% and max odds 0.890 (gate d). Term set changes: band23 replaces band3p |
| value shrink 8 | — | — | — | 6 | $50.2M ↑ | REJECT — WF median miss worsens (0.786 vs 0.753), top implied +36% |
| value shrink 20 | — | — | — | 5 | **$28.3M ↓** | KEEP as component — value typical miss improves in BOTH tests (LOO 1.143 vs 1.188, WF 0.745 vs 0.753), RMSEs within the model's own 1% guard; rank-1 implied −23% (conservative), implied total $815.6M ↓. Brier unchanged (value side only), so it cannot pass gate (a) alone |
| value shrink 30 | — | — | — | 7 | $25.4M | REJECT — selection adds the age term, LOO RMSE +1.2%, FARM 7, implied total $997.9M (optimism in aggregate) |

Round-1 conclusions: the odds ridge is already well placed (3 is near
the optimum; less helps 10-fold but hurts walk-forward — the WF half is
younger, exactly the distribution shift the ridge guards against). The
two live leads are the **age offset** (real Brier gains, but it lifts
the top row's odds) and **value shrink 20** (real value gains, pulls
the top row's launch value down hard). They act on opposite sides of
the same product (implied = odds × launch), so round 2 tests them
together, plus refinements of each.

### Round 2 — combinations and refinements

| Variant | KF | WF | acc | FARM | Top implied | Max odds | Verdict |
|---|---|---|---|---|---|---|---|
| age offset +60 | 0.201215 ↓ | 0.223502 ↓ | 0.6409 ↓ | 5 | $38.1M ↑ | 0.886 ↑ | REJECT — accuracy |
| age offset +180 | 0.204100 ↓ | 0.224742 ↑ | 0.6440 | 6 | $36.6M | 0.866 | REJECT — WF worse; selection drops both band steps |
| **ageoff90 + vshrink20** | **0.200818 ↓** | **0.223657 ↓** | **0.6440 =** | **4** | **$29.5M ↓** | 0.890 ↑ | NEAR-PASS — every gate green except max board odds +0.019 (one mid-board row, katana-dex #43: 0.871 → 0.890) |
| ageoff90 + catshrink5 | 0.200427 ↓ | 0.224123 ↑ | 0.6656 ↑ | 5 | $37.7M ↑ | 0.893 ↑ | REJECT — WF worse by 0.00003, top implied up |
| ageoff90 + ridge 2 / 5 | ≥0.2072 | ≥0.2257 | — | 6–7 | — | — | REJECT — band selection collapses; ridge 3 is load-bearing at offset 90 |
| ageoff60 + vshrink20 | 0.201215 ↓ | 0.223502 ↓ | 0.6409 ↓ | 4 | $29.3M ↓ | 0.886 ↑ | REJECT — accuracy |
| catshrink5 + vshrink20 | 0.204972 ↓ | 0.223300 ↓ | 0.6347 ↓ | 5 | $27.7M ↓ | 0.874 ↑ | REJECT — accuracy (gate b again) |
| band3p edge 1095→1460 | 0.211517 ↑ | 0.238830 ↑ | 0.6656 ↑ | 7 | $33.7M | 0.827 | REJECT — band3p falls out of the fit entirely |

Row-level diagnosis of the near-pass: the rank-1 row
(polymarket-international) moves odds 0.783 → 0.814 under the age
offset, but its launch value falls $47.19M → $36.20M under shrink 20,
so its implied value falls 20% — the row is priced *more*
conservatively overall. The only optimism gauge still pointing the
wrong way is the single highest fitted odds anywhere on the board
(katana-dex, #43). Round 3 therefore tests capping the stated odds:
the fitted curve's extreme tail is an extrapolation past the record's
best-evidenced rates (the 3y+ band's actual rate is 79%), and a stated
cap is a conservatism device the model's own text can defend.

### Round 3 — the cap, and sensitivity around the winner

| Variant | KF | WF | acc | FARM | Top implied | Max odds | Verdict |
|---|---|---|---|---|---|---|---|
| ageoff90 + vshrink20 + clamp 87% | 0.200763 ↓ | 0.223657 ↓ | 0.6440 = | 4 | $29.5M ↓ | 0.870 ✓ | PASS all gates |
| **ageoff90 + vshrink20 + clamp 85%** | **0.200723 ↓** | **0.223657 ↓** | **0.6440 =** | **4** | **$29.5M ↓** | **0.850 ✓** | **PASS all gates — RECOMMENDED** |
| ageoff75 + vshrink20 | 0.200990 ↓ | 0.223454 ↓ | 0.6409 ↓ | 4 | $29.4M ↓ | 0.888 ↑ | REJECT — accuracy; offset 90 is not an arbitrary pick, 75 loses 3 WF rows |
| ageoff120 + vshrink20 | 0.200579 ↓ | 0.224648 ↑ | 0.6471 ↑ | 4 | $29.6M ↓ | 0.892 ↑ | REJECT — WF worse than baseline |
| ageoff90 + vshrink16 | 0.200818 ↓ | 0.223657 ↓ | 0.6440 = | 4 | $32.6M ↓ | 0.890 ↑ | Dominated by shrink 20 (value medians worse, top implied higher) |
| ageoff90 + vshrink24 | 0.200818 ↓ | 0.223657 ↓ | 0.6440 = | 7 | $24.1M | 0.890 ↑ | REJECT — value selection adds the age term, FARM 7, implied total $980M |

The cap costs nothing measurable: at 85% the 10-fold Brier is a hair
*better* than uncapped (0.200723 vs 0.200818 — the capped rows are
exactly the over-confident ones) and walk-forward is identical (no WF
test prediction reaches the cap). Clamp 85 vs 87 is a wash on metrics
(ΔKF 0.00004); 85 is chosen because it puts the board's highest stated
odds unambiguously below the baseline's rather than at it.

## Recommended candidate — the v6 model (three changes, each evidence-led)

1. **Odds age feature: log(days + 90), not log(days + 30)**
   (`ODDS_AGE_OFFSET`). The +30 offset lets the log-age slope price a
   100-day-old protocol far from a 30-day-old one; the record's own
   staircase says the first year is one step, not a slope. At +90 the
   blind tests keep band12 and band23 (band3p falls away — the slope
   now carries the old end) and both Briers fall. Offsets 60/75 lose
   WF accuracy; 120 loses WF Brier. 90 is where both tests agree.
2. **Value category shrinkage: pseudo-count 20, not 12**
   (`CATEGORY_SHRINK`). Thin categories borrow more of the global
   multiple. Typical miss falls in both blind tests (LOO ×3.28 → ×3.14,
   WF ×2.12 → ×2.11) with RMSEs inside the model's own 1% guard, and
   the rank-1 row's launch value falls 23% — the board's headline
   number gets more conservative, not less.
3. **Stated odds clamped to 3–85%, not 3–97%.** No peer band in the
   record supports a stronger claim than the high-80s; the one row
   the uncapped fit priced at 89% is an extrapolation. The cap is
   stated in the model's text and enforced by its own gate.

Nothing else moves: same peer universes (92 value / all 758 odds), same
term-selection rules and margins, same ridge (3), same verdict
machinery (TVL-tiered deposit, $25/hr bar, T-bill 4%), same dashboard.

### Final local metrics — baseline vs v6 candidate

| Metric | v3/v5 baseline | v6 candidate | Δ |
|---|---|---|---|
| 10-fold Brier | 0.205513 | **0.200723** | −0.004790 |
| Walk-forward Brier | 0.224094 | **0.223657** | −0.000437 |
| WF base-rate Brier | 0.320689 | 0.320689 | — |
| WF hard accuracy @0.50 | 0.643963 | 0.643963 | 0 |
| Value LOO median \|log err\| | 1.188278 (×3.28) | **1.143168 (×3.14)** | −0.045 |
| Value WF median \|log err\| | 0.752944 (×2.12) | **0.745360 (×2.11)** | −0.008 |
| Odds terms kept | logAge, catShare, band3p, band12 | logAge, catShare, band12, band23 | — |
| Verdicts FARM / MARGINAL / SKIP | 6 / 139 / 53 | **4 / 144 / 50** | no inflation |
| Rank-1 implied (polymarket-intl) | $36,928,814 | **$29,463,751** | −20.2% |
| Rank-1 odds | 0.783 | 0.814 | +0.031 (launch −23% dominates) |
| Max board odds | 0.871 | **0.850** (capped) | −0.021 |
| Implied total | $836,148,422 | **$805,731,350** | −3.6% |

Gates: (a) both CV Briers strictly better on the same folds ✓
(b) hard accuracy unchanged ✓ (c) FARM 4 ≤ 6, verdict machinery
untouched ✓ (d) top implied −20%, max odds −0.021, implied total
−3.6% ✓ — the one increase, rank-1 odds +0.031, is more than offset
inside the same row by its launch value's −23%, so the row's priced
claim falls by a fifth (e) verified end-to-end below.

## End-to-end verification (gate e) — the shipped code path

The three changes were applied to v6's `lib/model.ts`
(`ODDS_AGE_OFFSET = 90`, `CATEGORY_SHRINK = 20`, clamp 0.85,
`MODEL_VERSION = launch-radar-6`), with the model's own text updated
to match (assumptions string, `boardIssue` bound and message, header
changelog item 8), plus `dashboard/MODEL.md`, `README.md`, and the two
hardcoded constants in `dashboard/app.js` (pseudo-count) and version
labels. The value model's own age feature keeps its +30 offset —
verified by grep; only the odds model's three sites use the new one.

- v6 `main.ts` on the sealed snapshot, twice: **exit 0** both runs
  (its `verifyEntry` re-derives every row's verdict from the row's own
  figures), stdout: "model launch-radar-6 … odds terms kept: logAge,
  catShare, band12, band23; odds Brier 10-fold 0.201, walk-forward
  0.224 (base 0.321); verdicts: 4 FARM, 144 MARGINAL, 50 SKIP".
- `board.json` byte-identical across runs and identical to the
  instrumented harness's board for the same constants (rank 1
  polymarket-international, implied $29,463,751, odds 0.814; max odds
  0.850; implied total $805,731,350). `dossier.json` deterministic.
- Screenshots regenerated from the v6 board (Playwright, 1440×900:
  board, Polymarket International detail, watchlist filter), palette-
  encoded to 256 colours as in v5 (76,175 / 64,446 / 76,250 B). The
  board shot's integrity strip recomputes and passes in the render.
- Final dossier **341,222 B** (v5: 340,633 B; the +589 B is the longer
  v6 text) — still ~439 KB under kiencx's 780,687 B, so the dossier
  tie-break v5 won stays won. Dashboard text 50,142 B ≤ 65,536 B cap.
- `vendor/makefun-board.ts` sha256-identical to v5's. Locked v3
  snapshot untouched. Nothing submitted, bundled, committed or pushed.

## Does the local gain plausibly map to the +1.49 judge points?

Plainly: **not in full.** The counting entry (v5) sits at 94.7181%,
1.49 points under the top-10 cutoff. The local gains are real but
modest where it matters most: the walk-forward Brier — the split that
mimics judging on unseen, later data — improves by only 0.0004, and
the larger 10-fold gain (−0.0048) is partly a same-distribution
effect. What argues for a judge gain is the direction of travel on
the axes the judge has demonstrably priced: v4 fell 2.6 points when
it inflated FARM (6 → 44) and priced rows optimistically; v6 moves
every one of those gauges the other way (FARM 4, top implied −20%,
total −3.6%, odds capped) with CV numbers that also improve. A fair
expectation is a few tenths of a judge point, up to roughly +1 in a
good reading — enough to matter in a dense field, not enough to
promise the top 10. The remainder of the gap, if it is closable at
all, likely lives in rubric dimensions (presentation, the judge's
reading of the value model's printed evidence) that no local metric
here can measure. Recommendation: submit-worthy as a strictly better
and strictly more conservative board that keeps the dossier
tie-break; do not submit it on an expectation of +1.49.
