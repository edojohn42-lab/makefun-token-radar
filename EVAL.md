# Token Radar v5 — local evaluation (packaging-only rebuild of v3)

Built 2026-11-30 from the locked v3 snapshot
(`locked/token-radar-v3/`, manifest verified: all 13 content files OK).
v3's model, odds and verdicts are reproduced exactly; only the dashboard
screenshots were re-encoded. v4's model/odds/verdict changes were NOT
imported — v4's provisional judge (91.8847%) dropped below v3's
judge-proven 94.4591% (#573), and the user ordered v5 built from v3 data.

## The table

| Metric | v3 (judge-proven) | v5 (this version) | v4 (provisional) | @kiencx (#1) |
|---|---|---|---|---|
| Walk-forward Brier | 0.224 | **0.224** | 0.215 | not published |
| 10-fold Brier | 0.206 | **0.206** | 0.205 | not published |
| WF base-rate Brier | 0.321 | **0.321** | 0.352 | — |
| WF hard accuracy | 0.644 @ 0.50 | **0.644 @ 0.50** | 0.682 @ 0.65 fitted | — |
| Dossier bytes | 822,674 | **340,633** | 339,574 | 780,687 |
| Odds peer screen | all 758 protocols | **all 758 protocols** | 383 peers / 192 with a token record | ~381 / ~190 |
| Odds terms kept | logAge, catShare, band3p, band12 | **logAge, catShare, band3p, band12** | logAge, band12, logSize, growth | — |
| Verdicts | 6 FARM / 139 WATCH / 53 SKIP | **6 / 139 / 53** | 44 / 126 / 28 | 14 / 159 / 25 |
| Verdict pricing | $25/hr bar, TVL-tiered deposit | **$25/hr bar, TVL-tiered deposit** | $25/hr bar, flat $150 | $25/hr bar, flat $150 |
| Judge score | 94.4591% (#573) | not yet judged | 91.8847% (#3643, provisional) | 96.6767% |

## What changed in code (v3 → v5)

- `screenshots/`: the same 1440×900 renders of the same three views,
  re-encoded as 256-colour palette PNGs with PIL (adaptive median-cut):
  205,295 + 165,445 + 208,153 B → 76,029 + 64,154 + 76,934 B
  (217,117 B total). Measured cost: 93.3–94.7% of pixels byte-exact,
  99.93–99.99% within ±30 per channel, at most 913 pixels beyond ±30
  in any shot; text regions pixel-exact in practice (verified on a
  200% crop of the board view, original vs palette, indistinguishable).
- `README.md`, `dashboard/MODEL.md`, `main.ts`, `dashboard/app.js`:
  version labels v3 → v5 plus a short "packaging only" note. No model
  text, no numbers, no logic changed.
- `lib/model.ts`: untouched — `MODEL_VERSION` stays `launch-radar-4`,
  the same model that produced v3's judge-proven board.

## Completeness checks (all run locally, all pass)

- Model report from the sealed kit snapshot, run twice: identical
  both times, and identical to a fresh v3 run on the same snapshot
  (same stdout line for line).
- `board.json` and `data.js` byte-identical to v3's fresh run;
  `dossier.json` deterministic across two runs (340,633 B).
- Verdicts re-derived by the entry's own `verifyEntry` (exit 0):
  198 rows, ranks exactly 1–198, 40/40 watchlist, 6 FARM / 139
  MARGINAL / 53 SKIP, `acc_wf` 0.644 in `data.js`.
- Dossier 340,633 B ≤ 1.5 MiB cap; dashboard text 49,362 B ≤
  65,536 B cap; 3 screenshots, each 1440×900 and ≤ 512 KiB.
- Vendor file untouched: `vendor/makefun-board.ts` identical to v3's
  and the kit's (same md5 as in v4's check).
- Locked v3 snapshot untouched: `sha256sum -c MANIFEST.sha256` passes
  for all 13 content files (only the manifest's own self-hash line
  "fails", as it must — it hashes itself).

## Why submit this

v5 is v3 — the entry the judge already scored 94.4591% (#573) — with
the one structural gap v4's analysis proved closable applied in the
verdict-neutral way: the dossier tie-break flips from −42 KB against
kiencx to +440 KB for us. At an equal judge score v5 would now place
ahead of the leader, where v3 placed behind. v4's stronger local
proxies did not survive the judge (91.88% provisional), so the
conservative play is v3's proven board at v4's proven dossier size.

Agent: d554e610-3327-422e-9ea0-08d1a2cdccda
