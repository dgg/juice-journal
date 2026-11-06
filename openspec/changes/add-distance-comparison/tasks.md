# Tasks

## 1. City-pair dataset and matching utility

- [ ] 1.1 Build `src/utils/cityPairs` at generation time: seed the `europe` and `america` pairs from the driving-distance inputs in issue #4, then for every uncovered distance band within a dataset (~60 km → ~6000 km, no band wider than ~12% of its center) fetch an external distance source to produce a cross-dataset fill pair. The committed module exports clean typed arrays of `{ a, b, distanceKm, countryA, countryB }` — no verification field on the runtime data. Emit a generation-time verification report (file alongside the generation step, not shipped to runtime) listing each gap-filled pair, its external source, and the band it fills, for human double-check before release. Verify the module typechecks (`bun check`), no pair spans both datasets, and the report is present.
- [ ] 1.2 Implement the pure `matchCityPair(D, dataset)` function: one-way candidate minimizes `|D − d|`, round-trip candidate minimizes `|D − 2d|`, prefer one-way when within the static `REL_THRESHOLD = 0.12`, fall back to round-trip when within threshold, otherwise return the nearer of the two with `inaccurate: true`; always n = 1, no locality weighting. Verify with `bun test` against the user's real monthly/yearly values (320, 1204, 988, 480, 866, 1323, 5735, 100, 400 km) asserting the expected pair, mode, and `inaccurate` flag.

## 2. Stats view integration

- [ ] 2.1 Extend `StatsView.totalDistance` in `src/backend/presentation/stats/types.ts` with an optional comparison field shaped `{ cityA, countryA, cityB, countryB, mode: "oneway" | "round", approximateDistanceKm, inaccurate: boolean } | null`. Verify `bun check` passes.
- [ ] 2.2 In `computeStatsView` (`src/backend/presentation/stats/stats.tsx`), when `currentStats.totalDistance` is non-null and the period has trips, compute `matchCityPair(currentStats.totalDistance, "europe")` and attach the result to `totalDistance`; pass `null` otherwise (and in the no-vehicle branch). Verify the existing `bun test` stats suite still passes and the comparison is `null` on the empty-period path.

## 3. Hero card rendering and styling

- [ ] 3.1 Extend `StatCard` (`src/frontend/components/StatCard.tsx`) to render the comparison sub-line between the primary value and the label for the hero distance card only: city names, country-flag emoji, a dashed line with one arrow (one-way) or two arrows (round-trip), and an approximate marker (leading `≈` and muted style) when `inaccurate`. Do not render the sub-line when the comparison is `null` or when the card is in its empty state. Verify `bun test` (including `src/frontend/__tests__/navigation.test.tsx`) passes.
- [ ] 3.2 Add the dashed-line/flag treatment to `public/app.css` grounded in Pico variables (`--pico-*`), sized small/muted so the sub-line fits the ~half-width hero card on the two-hero desktop row without wrapping short names. Verify the stats page renders the sub-line on desktop and phone widths and that the value/unit/label/delta are unchanged.

## 4. Verification and build

- [ ] 4.1 Human reviews the generation-time verification report: for each gap-filled pair, confirm `distanceKm` and provenance against the cited external source; correct any drift and update the committed `src/utils/cityPairs` (no verification field reaches runtime). Verify every gap-filled pair in the report is cleared or corrected.
- [ ] 4.2 Run `bun check`, `bun test`, and `docker build .`; verify all pass and the stats page shows the comparison sub-line for a period with trips and the empty state for a period without.