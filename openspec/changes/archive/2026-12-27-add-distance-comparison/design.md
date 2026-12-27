# Design

## Context

The stats page renders a `totalDistance` hero card via `StatsSummaryGrid` → `StatCard` (hero). `computeStatsView` in `src/backend/presentation/stats/stats.tsx` already computes `currentStats.totalDistance` (the period sum of `distance_km`) and attaches it to the view as `stats.totalDistance`. The hero card renders value, unit, label, and a last-period `Delta`. Styling is Pico-grounded; novelty elements with no Pico equivalent land in `public/app.css`. See `proposal.md` for motivation; see `specs/distance-comparison/spec.md` for the behavior contract.

## Goals / Non-Goals

**Goals:**
- Translate a period total distance into a single, relatable, one-way-or-round-trip city-pair journey.
- Keep the feature additive: no schema, no API, no runtime dependency.
- Encapsulate the matching logic in a `CitySet` class with a `search()` method, unit-testable against the curated dataset.

**Non-Goals:**
- Multi-leg or n× journeys (n > 1). Rejected by the prototype: "6× Athens→Tripoli" is less relatable than "1× Athens↔Thessaloniki".
- Locality weighting. Out of scope; closest-by-error wins regardless of country.
- A flag-rendering library. Emoji flags suffice on the macOS/Android targets.
- DB-backed pairs or proximity search in SQL. Out of scope (see Decisions).

## Decisions

### D1: Domain model — `City` class + `CitySet` over curated city maps
**Choice:** `src/backend/presentation/stats/relatable/City.ts` defines `City { name, country; flag }` where `flag` is a **getter** (not a method). `src/backend/presentation/stats/relatable/Europe.ts` and `Americas.ts` each export a city map (e.g., `Europe.Amsterdam: new City("Amsterdam", "NL")`) and a builder function (`europeize`/`americanize`) that adds upper-triangle edges via `CitySet.add(from, to, distance)`. `src/backend/presentation/stats/relatable/CitySet.ts` defines `CitySet`, which accumulates `Trip` objects and exposes `search(distance: number): RelatableTrip | null`. `src/backend/presentation/stats/relatable/CityPairs.ts` exports the `CityPairs` singleton: `europeize(americanize(new CitySet()))`.

**Alternatives considered:**
- *DB table + migration + seed, proximity search in SQL.* Moves the nearest-neighbor scan into the DB but leaves the one-way-first / round-trip-fallback / threshold / inaccurate-flag logic in app code anyway, because those are multi-step conditional rules, not a pure `ORDER BY abs(d - D)`. Adds a schema change (human-review gated per AGENTS.md) and an extra query in the stats hot path, for a dataset of tens of pairs that scans sub-millisecond in memory. Rejected.
- *Flat `{ a, b, distanceKm, countryA, countryB }[]` pairs + a pure `matchCityPair(D, pairs)` function (the first AI implementation).* Worked, but duplicated each city's country on every edge (~3,352 literals for 82 cities) and repeated names per edge. Rejected in favour of the normalized City/CitySet model.
- *External JSON file loaded at runtime.* Same data, worse type safety and an extra I/O path. Rejected.

**Rationale:** stores each city once in a named map, gives `City` a home for behavior (`flag` getter), and keeps the search encapsulated behind one `CitySet.search` entry point. The `Trip` constructor validates the distance (positive, finite); the `Candidate` class encapsulates the scoring logic.

### D2: Two continents as data, one `CityPairs` singleton; no transcontinental edges
**Choice:** Cities and edges are grouped by continent (`Europe` + `europeize`, `Americas` + `americanize`), and the singleton `CityPairs` assembles both. Edges only ever connect cities of the same continent, so no transcontinental journey can be produced even though search spans the full set.
**Alternatives considered:**
- *One undifferentiated global pool with cross-continent edges.* Produces transcontinental matches ("Athens → New York") that are not relatable as a single drive. Rejected by the user.
- *Per-continent `CitySet` instances + a pick-best wrapper.* Equivalent results, but forces the caller to coordinate two sets; a single `CityPairs` spanning both keeps the stats integration a single `CityPairs.search(D)` call.

### D3: n = 1, one-way first, round-trip fallback, minimize absolute error
**Choice:** For `D`, scan all trips; the one-way candidate is the trip minimizing `|D − oneway|`; the round-trip candidate is the trip minimizing `|D − return|` (where `return = 2 × oneway`). The `Candidate` accumulates the best of each across all trips, then `choose()` applies the threshold: prefer the one-way candidate when within threshold; otherwise the round-trip candidate if within threshold; otherwise the nearer of the two, flagged `inaccurate`.
**Rationale:** a *trip* is singular. The prototype showed n > 1 ("6× Athens→Tripoli" for 988 km) beats a single round-trip on raw error but is far less relatable. Capping at n = 1 and preferring the single relatable leg fixes this on real data (monthly 320–1323 km, yearly 5735 km all land on n = 1).

### D4: Static relative threshold (~12%) with an `inaccurate` flag
**Choice:** One static relative threshold `Candidate.RELATIVE_THRESHOLD = 0.12`. If the chosen journey's `|D − approx| / D` exceeds it, set `inaccurate: true`; the UI renders an approximate marker (leading `≈`, muted style). Always return a journey when one exists; never suppress for accuracy alone (only for empty/null distance — `search()` throws `RangeError` for non-positive or non-finite `D`).
**Alternatives considered:**
- *Magnitude-dependent thresholds (e.g. tighter for small D, looser for large D).* The dataset is dense at common driving distances (200–600 km) and sparse at the extremes; a relative threshold already self-adjusts to that density. Tuning around a problem the dataset solves adds complexity for no gain. Rejected.
- *Suppress when over threshold.* Rejected by the user: "closest is better than nothing"; surface it as approximate instead.

### D5: Dataset curation from complete matrices
**Choice:** The committed `Europe.ts` and `Americas.ts` are curated from `data/cities/europe.matrix.csv` (56 cities) and `data/cities/america.matrix.csv` (55 cities). Each matrix is a complete, symmetric distance table; the upper triangle (i < j) is encoded as `CitySet.add(from, to, distance)` calls. No calculated fills or haversine gaps — the matrices are complete. The code carries no verification field.

**Alternatives considered:**
- *Verification flag on each calculated pair.* Pollutes the runtime data with a curation concern. Rejected by the user.
- *Flat `{ a, b, distanceKm, countryA, countryB }[]` arrays (the first AI implementation).* Duplicated country on every edge. Rejected in favour of the normalized `City`-reference model.

**Rationale:** keeps the runtime data clean and normalized; each city is defined once; the matrices are the source of truth in `data/cities/`.

### D6: Emoji flags (no flag-pack dependency)
**Choice:** Render each country flag as the regional-indicator emoji pair (e.g. `🇬🇷`), exposed via the `City.flag` **getter**. Native on macOS and Android (the stated targets); no library, no CDN, no new dependency.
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

- **[Dataset coverage gaps]** → Some magnitudes (sub-100 km weeks) have no close pair. Mitigation: the `inaccurate` flag surfaces this honestly.
- **[Hero card crowding on narrow desktop]** → The two-hero row gives each card ~half width; long city names could wrap the sub-line. Mitigation: compact dashed-line treatment in `app.css`; the sub-line is small/muted; phone layout gives the hero full width.
- **[Flag emoji on non-target platforms]** → Windows renders letter pairs instead of flags. Mitigation: targets are macOS/Android; acceptable. No fallback added now.
- **[Object-reference identity]** → Edges hold `City` references; the `CityPairs` singleton is built once at module load, so identity is stable within a process. A future hand-edit duplicating a `City` instance would split the set — mitigated by defining each city exactly once in the `Europe`/`Americas` maps.

## Migration Plan

1. Add `src/backend/presentation/stats/relatable/City.ts` (City class with `flag` getter).
2. Add `src/backend/presentation/stats/relatable/Europe.ts` (56 cities + `europeize` builder) and `Americas.ts` (55 cities + `americanize` builder), curated from `data/cities/*.matrix.csv`.
3. Add `src/backend/presentation/stats/relatable/CitySet.ts` (CitySet + Trip + Candidate + RelatableTrip + `search()`).
4. Add `src/backend/presentation/stats/relatable/CityPairs.ts` (the `CityPairs` singleton).
5. Extend `StatsView.totalDistance` in `src/backend/presentation/stats/types.ts` with `comparison?: RelatableTrip | null`.
6. Attach `CityPairs.search(total)` in `computeStatsView` when `currentStats.totalDistance` is non-null and the period has trips; pass `null` otherwise.
7. Render the sub-line in `StatCard` for hero distance cards only, using `match.from.flag` / `match.to.flag` (getters); add the `app.css` treatment.
8. Verify with `bun test`, `bun check`, and `docker build .`.

**Rollback:** revert the `StatCard` sub-line and the `computeStatsView` match attachment; the `relatable/` module becomes dead code — remove in a follow-up cleanup. No migration to reverse.

## Open Questions

None — a single `CityPairs` spanning both continents resolves dataset selection, and the curated matrices are complete (no calculated fills needed).