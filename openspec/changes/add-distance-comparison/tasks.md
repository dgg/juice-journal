# Tasks

## 1. City-pair domain model and matching

- [x] 1.1 Curate `src/backend/utils/cityPairs.ts` from the issue #4 sources (Engineering ToolBox + EuroDrive for Europe, Mapcrow for America): instantiate each city once via `City` (`src/backend/utils/city.ts`) with its country, export `europeanCities`/`americanCities` and edges (`[City, City, number][]`) that reference the instances. EuroDrive-only ↔ toolbox distances (uncovered by either matrix) computed by haversine during curation. Verify `bun check` passes, no edge crosses continents, and the dataset carries no verification field.
- [x] 1.2 Implement `CitySet` (`src/backend/utils/citySet.ts`): `search(distanceKm)` does one-way-first, round-trip fallback (n = 1), applies the static `REL_THRESHOLD = 0.12`, and returns `{ cityA, cityB, mode, approximateDistanceKm, inaccurate }`; the constructor asserts unique city names; export a `citySet` singleton spanning both continents. Verify with `bun test` against the user's real monthly/yearly values (320, 1204, 988, 480, 866, 1323, 5735, 100, 400 km) asserting the expected cities, mode, and `inaccurate` flag.

## 2. Stats view integration

- [x] 2.1 Extend `StatsView.totalDistance` in `src/backend/presentation/stats/types.ts` with an optional comparison field (`CityPairMatch | null`). Verify `bun check` passes.
- [x] 2.2 In `computeStatsView` (`src/backend/presentation/stats/stats.tsx`), when `currentStats.totalDistance` is non-null and the period has trips, attach `citySet.search(currentStats.totalDistance)`; pass `null` otherwise (and in the no-vehicle branch). Verify the `bun test` suite passes and the comparison is `null` on the empty-period path.

## 3. Hero card rendering and styling

- [x] 3.1 Extend `StatCard` (`src/frontend/components/StatCard.tsx`) to render the comparison sub-line between the primary value and the label for the hero distance card only: city names, flags via `City.flag()`, a dashed leg with one arrow (one-way) or two (round-trip), and an approximate marker (leading `≈`, muted style) when `inaccurate`. Do not render the sub-line when the comparison is `null` or in the empty state. Verify `bun test` (including `src/frontend/__tests__/navigation.test.tsx`) passes.
- [x] 3.2 Add the dashed-line/flag treatment to `public/app.css` grounded in Pico variables (`--pico-*`), sized small/muted so the sub-line fits the ~half-width hero card on the two-hero desktop row. Verify the stats page renders the sub-line on desktop and phone widths and that the value/unit/label/delta are unchanged.

## 4. Verification and build

- [ ] 4.1 Human review of the calculated EuroDrive-only ↔ toolbox distances (370 pairs computed by haversine) and confirmation that great-circle (not driving distance) is acceptable. Correct any drift in `src/backend/utils/cityPairs.ts` (the runtime dataset stays clean).
- [x] 4.2 Run `bun check`, `bun test`, and `docker build .`; verify all pass and the stats page shows the comparison sub-line for a period with trips and the empty state for a period without.