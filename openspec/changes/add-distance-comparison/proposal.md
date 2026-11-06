# Proposal

## Why

Aggregate distances ("988 km this month") are abstract and forgettable. Translating a total into a single relatable city-pair journey ("≈ Athens ↔ Thessaloniki, round trip") makes the number stick. Issue #4 asks for this as a delighter on the stats page. The user's own commuting data (monthly 320–1323 km, yearly 5735 km) lands cleanly on single one-way or round-trip legs across Europe and the Americas, so the feature pays off with real data rather than awkward multipliers.

## What Changes

- Add a static, code-resident dataset of city pairs (city A, city B, one-way driving distance in km, ISO-2 country codes), split into two datasets: `europe` and `america`. No transcontinental pairs; matching runs within a single dataset.
- Add a pure matching function: given an aggregate distance `D`, return the best **single** journey — one-way `A → B` preferred, round-trip `A ↔ B` (2× distance) as fallback — minimizing absolute error. No multiplier beyond 1; no locality weighting.
- Add a static relative error threshold (~12%). When the best match exceeds it, still return the nearest pair but mark it `inaccurate` so the UI can signal "≈, not exact."
- The dataset is complete at creation: seeded from the driving-distance inputs in issue #4 and filled out for uncovered distance bands by fetching external distance sources at generation time. The committed `src/utils/cityPairs` carries no verification field. Gap-filled pairs (cross-dataset fills for uncovered bands) are recorded in a generation-time verification report for the human to double-check before release; the flag never reaches the runtime dataset.
- Render the matched comparison as a sub-line inside the **total distance** hero card on the stats page, between the value and the label: city names, country flags (emoji, native on macOS/Android), and a dashed line with one arrow (one-way) or two arrows (round-trip).
- City names render in English, as stored.
- No schema, API, or runtime dependency changes. Emoji flags require no library; a flag-pack dependency is not added.

## Capabilities

### New Capabilities
- `distance-comparison`: Translate an aggregate trip distance into a relatable single city-pair journey (one-way or round-trip) via a static, code-resident dataset, and render it as a comparison sub-line in the stats total-distance hero card with an inaccurate-flag fallback.

### Modified Capabilities
<!-- none — the comparison is additive to the existing total-distance hero card; the trip-stats hero-tier requirement (exactly two hero cards) is unchanged. -->

## Impact

- New code: `src/backend/utils/city.ts` (`City` class), the curated `src/backend/utils/cityPairs.ts` (city instances + edges referencing them), and `src/backend/utils/citySet.ts` (`CitySet` + `citySet` singleton encapsulating the matching logic); tested via `bun test`.
- Modified: `computeStatsView` in `src/backend/presentation/stats/stats.tsx` to attach the match to the `totalDistance` view field; `StatCard` (`src/frontend/components/StatCard.tsx`) to render the comparison sub-line for hero distance cards; `public/app.css` for the dashed-line/flag treatment (Pico has no native equivalent).
- No DB schema, no API endpoint, no new runtime dependency.
- **Rollback**: the comparison is purely additive behind the hero card. Roll back by reverting the `StatCard` sub-line render and the `computeStatsView` match attachment; the dataset and util become dead code with no effect. Remove `src/utils/cityPairs` and the util in a follow-up cleanup. No migration to reverse.