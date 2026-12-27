# Wire the relatable CitySet into the stats view

## Context

`src/backend/presentation/stats/relatable/` holds the hand-crafted relatable domain:
`City.ts` (strict `City`, `flag` **getter**), `CitySet.ts` (`Trip` / `Candidate` / `RelatableTrip` + `search()`), `Europe.ts` and `Americas.ts` (curated matrices exposed as `europeize` / `americanize` builders), and `CityPairs.ts` (the combined singleton).

The stats view currently uses the AI-generated utils artifacts: `src/backend/utils/citySet.ts` (`CityPairMatch`), `src/backend/utils/cityPairs.ts` (the committed dataset), and `src/backend/utils/city.ts`. Goal: make the relatable module the single source of relatable trips for the stats view and delete the utils artifacts.

Known issues to fix during wiring:
- `relatable/CityPairs.ts` has a typo (`eurpeize`) and won't compile.
- `relatable/CitySet.ts` has a dead `public static CitySet build()` superseded by the `CityPairs` singleton.

## Decisions

1. **Adopt `RelatableTrip` as the view contract.** `CitySet.search()` returns `RelatableTrip | null` (`{ from, to, distance, isReturn, inaccurate }`). Replace `CityPairMatch` throughout the view layer. `City.flag` is a getter — render `city.flag`, not `city.flag()`.
2. **Delete the utils artifacts:** `src/backend/utils/citySet.ts`, `src/backend/utils/cityPairs.ts`, `src/backend/utils/city.ts`, and `src/backend/utils/citySet.test.ts`. The relatable module becomes the only implementation.
3. **Fix `CityPairs.ts`:** `eurpeize` → `europeize`; keep `export const CityPairs = europeize(americanize(new CitySet()))`.
4. **Remove `CitySet.build()`** from `relatable/CitySet.ts` (dead after the singleton moves to `CityPairs.ts`).

## Changes

1. `src/backend/presentation/stats/relatable/CityPairs.ts` — fix the typo; keep the singleton export.
2. `src/backend/presentation/types.ts` — change `DistanceStat.comparison?: CityPairMatch | null` to `RelatableTrip | null`, imported (type-only) from `./stats/relatable/CitySet`. Drop the `../utils/citySet` import.
3. `src/backend/presentation/stats/stats.tsx` — replace `import { citySet } from "../../utils/citySet"` with `import { CityPairs } from "./relatable/CityPairs"`; change `citySet.search(currentStats.totalDistance)` → `CityPairs.search(currentStats.totalDistance)`. The no-vehicle branch already sets `comparison: null` (still valid as `RelatableTrip | null`).
4. `src/frontend/components/StatCard.tsx` — import `RelatableTrip` from `../../backend/presentation/stats/relatable/CitySet`; rewrite `CityComparison`:
   - `match.cityA`/`cityB` → `match.from`/`match.to`
   - `match.approximateDistanceKm` → `match.distance`
   - `match.mode === "oneway"` → `match.isReturn ? "◀──▶" : "──▶"`
   - `match.cityA.flag()` → `match.from.flag` (getter; same for `to`)
   - accessible label: `${from.name} to ${to.name}${isReturn ? " and back" : ""}, about ${distance} kilometers`
   - keep suppressing the sub-line when `comparison` is `null` or the card is empty.
5. `src/frontend/fragments/StatsSummaryGrid.tsx` — no logic change; `DistanceStat` (now carrying `RelatableTrip`) still flows through `data.totalDistance.comparison`.
6. Delete `src/backend/utils/citySet.ts`, `src/backend/utils/cityPairs.ts`, `src/backend/utils/city.ts`, `src/backend/utils/citySet.test.ts`.
7. Tests:
   - Keep `src/backend/presentation/stats/relatable/City.test.ts` and `CitySet.test.ts`.
   - Add `src/backend/presentation/stats/relatable/CityPairs.test.ts` with `CityPairs.search()` regression cases for the reference distances (320, 1204, 988, 480, 866, 1323, 5735, 100, 400 km). **Compute the expected `from`/`to`/`distance`/`isReturn`/`inaccurate` by running `CityPairs.search()` first** — the new Europe/Americas matrices differ from the old `utils/cityPairs.ts`, so the prior expectations do not carry over.

## Data flow

```
Europe.ts   ─┐
              ├─> CityPairs (CitySet singleton) ──search(D)──> RelatableTrip | null
Americas.ts ─┘                                            │
                                                           v
stats.tsx: totalDistance.comparison = CityPairs.search(total)
                                                           │
                                                           v
StatsSummaryGrid ─> StatCard.CityComparison renders from/to/distance/isReturn/inaccurate + from.flag / to.flag
```

## Edge cases / failure modes

- `City` throws on non-`[A-Z]{2}` country codes; all curated codes are uppercase 2-letter, so module load is safe. Any future bad code fails fast at import.
- `search()` returns `null` for non-positive / NaN / empty set; the no-vehicle and no-trips paths pass `null` and `StatCard` keeps suppressing the sub-line.
- Edges hold object references; `CityPairs` is built once at module load, so identity is stable within a process.
- `flag` is a getter — do not call it.

## Validation

- `bun check` passes with no remaining references to `utils/citySet`, `utils/cityPairs`, `utils/city`, or `CityPairMatch`.
- `bun test` green: `relatable/City.test.ts`, `relatable/CitySet.test.ts`, the new `CityPairs` real-data test, and `src/frontend/__tests__/navigation.test.tsx` (StatsPage / HomePage render).
- Manual: the stats hero card shows the relatable sub-line for a period with trips and the empty state for a period without.

## Open questions

- Whether to relocate `DistanceStat` out of the shared `presentation/types.ts` into `stats/types.ts` (only stats uses it). Deferred — keep it where it is; only its `comparison` field type changes.