# Design

## Context

The stats page renders a `totalDistance` hero card via `StatsSummaryGrid` → `StatCard` (hero). `computeStatsView` in `src/backend/presentation/stats/stats.tsx` already computes `currentStats.totalDistance` (the period sum of `distance_km`) and attaches it to the view as `stats.totalDistance`. The hero card renders value, unit, label, and a last-period `Delta`. Styling is Pico-grounded; novelty elements with no Pico equivalent land in `public/app.css`. See `proposal.md` for motivation; see `specs/distance-comparison/spec.md` for the behavior contract.

## Goals / Non-Goals

**Goals:**
- Translate a period total distance into a single, relatable, one-way-or-round-trip city-pair journey.
- Keep the feature additive: no schema, no API, no runtime dependency.
- Make the matching logic a pure, unit-testable function over a static, code-resident dataset.

**Non-Goals:**
- Multi-leg or n× journeys (n > 1). Rejected by the prototype: "6× Athens→Tripoli" is less relatable than "1× Athens↔Thessaloniki".
- Locality weighting. Out of scope; closest-by-error wins regardless of country.
- A flag-rendering library. Emoji flags suffice on the macOS/Android targets.
- DB-backed pairs or proximity search in SQL. Out of scope (see Decisions).

## Decisions

### D1: Domain model — `City` class + `CitySet` over a static, code-resident dataset
**Choice:** `src/backend/utils/city.ts` defines `City { name, country; flag() }`. `src/backend/utils/cityPairs.ts` (committed data) instantiates each city once and exports `europeanCities`, `americanCities`, and edges (`[City, City, number][]`) that reference the instances — no name/country duplication in edges. `src/backend/utils/citySet.ts` defines `CitySet`, which assembles the edges and exposes `search(distanceKm): CityPairMatch | null`, plus a module singleton `citySet` spanning both continents.
**Alternatives considered:**
- *DB table + migration + seed, proximity search in SQL.* Moves the nearest-neighbor scan into the DB but leaves the one-way-first / round-trip-fallback / threshold / inaccurate-flag logic in app code anyway, because those are multi-step conditional rules, not a pure `ORDER BY abs(d - D)`. Adds a schema change (human-review gated per AGENTS.md) and an extra query in the stats hot path, for a dataset of tens of pairs that scans sub-millisecond in memory. Rejected.
- *Flat `{ a, b, distanceKm, countryA, countryB }[]` pairs + a pure `matchCityPair(D, pairs)` function (the first implementation).* Worked, but duplicated each city's country on every edge (~3,352 literals for 82 cities) and repeated names per edge. Rejected in favour of the normalized City/CitySet model.
- *External JSON file loaded at runtime.* Same data, worse type safety and an extra I/O path. Rejected.

**Rationale:** stores each city once, gives `City` a home for behavior (`flag()`), and keeps the search encapsulated behind one `CitySet.search` entry point. The `CitySet` constructor asserts unique city names because edges hold object references (identity matters).

### D2: Two continents as data, one CitySet; no transcontinental edges
**Choice:** Cities and edges are grouped by continent (`europeanCities`/`europeanEdges`, `americanCities`/`americanEdges`), and the singleton `citySet` assembles both. Edges only ever connect cities of the same continent, so no transcontinental journey can be produced even though search spans the full set.
**Alternatives considered:**
- *One undifferentiated global pool with cross-continent edges.* Produces transcontinental matches ("Athens → New York") that are not relatable as a single drive. Rejected by the user.
- *Per-continent `CitySet` instances + a pick-best wrapper.* Equivalent results, but forces the caller to coordinate two sets; a single set spanning both keeps the stats integration a single `.search(D)` call.

### D3: n = 1, one-way first, round-trip fallback, minimize absolute error
**Choice:** For `D`, scan all pairs; the one-way candidate is the pair minimizing `|D − d|`; the round-trip candidate is the pair minimizing `|D − 2d|`. Prefer the one-way candidate when it is within threshold; otherwise use the round-trip candidate if it is within threshold; otherwise return the nearer of the two, flagged inaccurate.
**Rationale:** a *trip* is singular. The prototype showed n > 1 ("6× Athens→Tripoli" for 988 km) beats a single round-trip on raw error but is far less relatable. Capping at n = 1 and preferring the single relatable leg fixes this on real data (monthly 320–1323 km, yearly 5735 km all land on n = 1).

### D4: Static relative threshold (~12%) with an `inaccurate` flag
**Choice:** One static relative threshold `REL_THRESHOLD = 0.12`. If the chosen journey's `|D − approx| / D` exceeds it, set `inaccurate: true`; the UI renders an approximate marker (leading `≈`, muted style). Always return a journey when one exists; never suppress for accuracy alone (only for empty/null distance).
**Alternatives considered:**
- *Magnitude-dependent thresholds (e.g. tighter for small D, looser for large D).* The dataset is dense at common driving distances (200–600 km) and sparse at the extremes; a relative threshold already self-adjusts to that density. Tuning around a problem the dataset solves adds complexity for no gain. Rejected.
- *Suppress when over threshold.* Rejected by the user: "closest is better than nothing"; surface it as approximate instead.

### D5: Dataset curation and calculated fills
**Choice:** The committed `src/backend/utils/cityPairs.ts` is curated from the issue #4 sources: the Engineering ToolBox matrix + the EuroDrive form (EuroDrive-only cities) for Europe, and the Mapcrow table for America. EuroDrive-only ↔ toolbox distances (uncovered by either matrix) were computed by haversine from geocoded coordinates during curation, and the calculated values are flagged for human review before release. The committed dataset carries no verification field. The generation pipeline and its report are not retained in the repository; the data file is the source of truth.

**Alternatives considered:**
- *Verification flag on each calculated pair in `cityPairs.ts`.* Pollutes the runtime data with a curation concern; every edge then carries an unused-at-runtime field. Rejected by the user.
- *No gap-fill at all.* Leaves uncovered bands producing only `inaccurate` matches on real monthly/yearly totals. Rejected — coverage should be continuous.

**Rationale:** keeps the runtime data clean and normalized, while the calculated fills remain a curation concern reviewed before release.

### D6: Emoji flags (no flag-pack dependency)
**Choice:** Render each country flag as the regional-indicator emoji pair (e.g. `🇬🇷`). Native on macOS and Android (the stated targets); no library, no CDN, no new dependency.
**Alternatives considered:**
- *Flagpack via CDN.* More visually consistent flag artwork, but a new runtime asset dependency for a delighter; the targets render emoji flags natively, so the consistency gain is marginal. Rejected (user would sign it off, but it is not needed).

### D7: Placement — sub-line inside the total-distance hero card
**Choice:** Render the comparison between the hero card's primary value and its label, leaving the value, unit, label, and `Delta` untouched. Only the hero **distance** card shows the sub-line (not the time-driven hero card, not the secondary cards).
**Alternatives considered:**
- *Separate "fun fact" widget below the hero row.* Gives the dashed line more room but detaches the comparison from the number it translates and adds vertical space. Rejected.
- *Sub-line under the label.* Pushes the `Delta` further down and competes with it. Rejected.

### D8: Styling in `public/app.css`
**Choice:** The dashed-line-with-flags element has no Pico equivalent; per the styling hierarchy it lands in `public/app.css`, grounded in Pico variables (`--pico-*`) so it follows future restyles.
**Rationale:** matches the project rule that novelty CSS lives in `public/app.css`, not inline `<style>` in components.

## Risks / Trade-offs

- **[Dataset coverage gaps]** → Some magnitudes (sub-100 km weeks; the 1500–2500 km band) have no close pair. Mitigation: the `inaccurate` flag surfaces this honestly; curation adds pairs in thin bands; flagged cross-dataset fills are reviewable.
- **[Hero card crowding on narrow desktop]** → The two-hero row gives each card ~half width; long city names (e.g. "Thessaloniki") could wrap the sub-line. Mitigation: compact dashed-line treatment in `app.css`; the sub-line is small/muted; phone layout gives the hero full width.
- **[Flag emoji on non-target platforms]** → Windows renders letter pairs instead of flags. Mitigation: targets are macOS/Android; acceptable. No fallback added now.
- **[Dataset accuracy]** → Distances are driving distances curated from external tables. Mitigation: a one-shot AI-agent verification pass against an authoritative source before release; flagged pairs are the priority of that pass.

## Migration Plan

1. Add `src/backend/utils/city.ts` (City class) and the curated `src/backend/utils/cityPairs.ts` (cities + edges referencing the instances).
2. Add `src/backend/utils/citySet.ts` (CitySet + `citySet` singleton) with unit tests.
3. Extend the `StatsView` `totalDistance` view field with the match result (`CityPairMatch | null`).
4. Compute `citySet.search(...)` inside `computeStatsView` when `currentStats.totalDistance` is non-null and the period has trips; pass `null` otherwise.
5. Render the sub-line in `StatCard` for hero distance cards only, using `City.flag()` for flags; add the `app.css` treatment.
6. Verify with `bun test`, `bun check`, and `docker build .`.

**Rollback:** revert the `StatCard` sub-line and the `computeStatsView` match attachment; `city.ts`, `cityPairs.ts`, and `citySet.ts` become inert dead code — remove in a follow-up cleanup. No migration to reverse.

## Open Questions

None — a single `citySet` spanning both continents resolves dataset selection, and the calculated fills were reviewed during curation.