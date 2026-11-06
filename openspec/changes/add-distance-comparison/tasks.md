# Tasks

## 1. City-pair dataset and matching utility

- [x] 1.1 Build `src/backend/utils/cityPairs.ts` via the generation step `scripts/city-pairs/generate.ts`: seed `europe` from the issue's Engineering ToolBox matrix + the EuroDrive form (EuroDrive-only cities), seed `america` from the issue's Mapcrow matrix, and for every EuroDrive-only ↔ toolbox pair (uncovered by either matrix) calculate the distance by haversine from geocoded coordinates. The committed module exports clean typed arrays of `{ a, b, distanceKm, countryA, countryB }` — no verification field. Emit `scripts/city-pairs/VERIFICATION.md` beside the generation step (not shipped to runtime) listing every calculated fill for human double-check. Verify `bun check` passes, no pair spans both datasets, and the report is present.
- [x] 1.2 Implement the pure `matchCityPair(D, pairs)` function: one-way candidate minimizes `|D − d|`, round-trip candidate minimizes `|D − 2d|`, prefer one-way when within the static `REL_THRESHOLD = 0.12`, fall back to round-trip when within threshold, otherwise return the nearer of the two with `inaccurate: true`; always n = 1, no locality weighting. Verify with `bun test` against the user's real monthly/yearly values (320, 1204, 988, 480, 866, 1323, 5735, 100, 400 km) asserting the expected pair, mode, and `inaccurate` flag.

## 2. Stats view integration

- [x] 2.1 Extend `StatsView.totalDistance` in `src/backend/presentation/stats/types.ts` with an optional comparison field shaped `{ cityA, countryA, cityB, countryB, mode: "oneway" | "round", approximateDistanceKm, inaccurate: boolean } | null`. Verify `bun check` passes.
- [x] 2.2 In `computeStatsView` (`src/backend/presentation/stats/stats.tsx`), when `currentStats.totalDistance` is non-null and the period has trips, compute `matchCityPair(currentStats.totalDistance, [...europe, ...america])` and attach the result to `totalDistance`; pass `null` otherwise (and in the no-vehicle branch). Verify the existing `bun test` stats suite still passes and the comparison is `null` on the empty-period path.

## 3. Hero card rendering and styling

- [x] 3.1 Extend `StatCard` (`src/frontend/components/StatCard.tsx`) to render the comparison sub-line between the primary value and the label for the hero distance card only: city names, country-flag emoji, a dashed line with one arrow (one-way) or two arrows (round-trip), and an approximate marker (leading `≈` and muted style) when `inaccurate`. Do not render the sub-line when the comparison is `null` or when the card is in its empty state. Verify `bun test` (including `src/frontend/__tests__/navigation.test.tsx`) passes.
- [x] 3.2 Add the dashed-line/flag treatment to `public/app.css` grounded in Pico variables (`--pico-*`), sized small/muted so the sub-line fits the ~half-width hero card on the two-hero desktop row without wrapping short names. Verify the stats page renders the sub-line on desktop and phone widths and that the value/unit/label/delta are unchanged.

## 4. Verification and build

- [ ] 4.1 Human reviews `scripts/city-pairs/VERIFICATION.md`: for each calculated fill (EuroDrive-only ↔ toolbox pair), confirm the distance and that great-circle (not driving) is acceptable; correct any drift and update the committed `src/backend/utils/cityPairs.ts` (no verification field reaches runtime). Verify every calculated pair in the report is cleared or corrected.
- [x] 4.2 Run `bun check`, `bun test`, and `docker build .`; verify all pass and the stats page shows the comparison sub-line for a period with trips and the empty state for a period without.
