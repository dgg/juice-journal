# Proposal

## Why

Aggregate distances ("988 km this month") are abstract and forgettable. Translating a total into a single relatable city-pair journey ("≈ Berlin → Le Havre, one-way") makes the number stick. Issue #4 asks for this as a delighter on the stats page. The user's own commuting data (monthly 320–1323 km, yearly 5735 km) lands cleanly on single one-way or round-trip legs across Europe and the Americas, so the feature pays off with real data rather than awkward multipliers.

## What Changes

- Add a static, code-resident dataset of city pairs (city A, city B, one-way driving distance in km, ISO-2 country codes), split into two datasets: European (`Europe.ts`) and American (`Americas.ts`). No transcontinental pairs; matching runs across the combined `CityPairs` singleton, but no edge ever connects a European city to an American one.
- Add a matching class (`CitySet`) that, given an aggregate distance `D`, returns the best **single** journey — one-way `A → B` preferred, round-trip `A ↔ B` (2× distance) as fallback — minimizing absolute error. No multiplier beyond 1; no locality weighting.
- Add a static relative error threshold (~12%, `Candidate.RELATIVE_THRESHOLD`). When the best match exceeds it, still return the nearest pair but mark it `inaccurate` so the UI can signal "≈, not exact."
- The datasets are complete and curated from the driving-distance matrices in `data/cities/europe.matrix.csv` and `data/cities/america.matrix.csv`. Each city is defined once (in the `Europe`/`Americas` city maps); edges reference the `City` instances. The committed code carries no verification field — the data is the source of truth.
- Render the matched comparison as a sub-line inside the **total distance** hero card on the stats page, between the value and the label: city names, country flags (emoji, native on macOS/Android), and a dashed line with one arrow (one-way) or two arrows (round-trip).
- City names render in English, as stored.
- No schema, API, or runtime dependency changes. Emoji flags require no library; a flag-pack dependency is not added.

## Capabilities

### New Capabilities
- `distance-comparison`: Translate an aggregate trip distance into a relatable single city-pair journey (one-way or round-trip) via a static, code-resident dataset (`CitySet` + `CityPairs`), and render it as a comparison sub-line in the stats total-distance hero card with an inaccurate-flag fallback.

### Modified Capabilities
<!-- none — the comparison is additive to the existing total-distance hero card; the trip-stats hero-tier requirement (exactly two hero cards) is unchanged. -->

## Impact

- New code: `src/backend/presentation/stats/relatable/City.ts` (`City` class with `flag` getter), `src/backend/presentation/stats/relatable/Europe.ts` (56 European cities + `europeize` builder), `src/backend/presentation/stats/relatable/Americas.ts` (55 American cities + `americanize` builder), `src/backend/presentation/stats/relatable/CitySet.ts` (`CitySet` with `Trip`/`Candidate`/`RelatableTrip` + `search()`), `src/backend/presentation/stats/relatable/CityPairs.ts` (`CityPairs` singleton spanning both continents); tested via `bun test`.
- Modified: `computeStatsView` in `src/backend/presentation/stats/stats.tsx` to attach `CityPairs.search(total)` to the `totalDistance` view field; `StatCard` (`src/frontend/components/StatCard.tsx`) to render the comparison sub-line (`RelatableTrip`) for hero distance cards; `public/app.css` for the dashed-line/flag treatment (Pico has no native equivalent).
- No DB schema, no API endpoint, no new runtime dependency.
- **Rollback**: the comparison is purely additive behind the hero card. Roll back by reverting the `StatCard` sub-line render and the `computeStatsView` match attachment; the `relatable/` module becomes dead code — remove in a follow-up cleanup. No migration to reverse.