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

### D1: Static, code-resident dataset (not a database table)
**Choice:** `src/backend/utils/cityPairs.ts` — a generated typed TS module exporting `europe` and `america` arrays of `{ a, b, distanceKm, countryA, countryB }` (clean: no verification field on the runtime data), plus a pure `matchCityPair(D, pairs)` function in `src/backend/utils/matchCityPair.ts`. The dataset is complete and clean at commit time; it is built by the generation step `scripts/city-pairs/generate.ts` (see D5), not hand-edited per pair.
**Alternatives considered:**
- *DB table + migration + seed, proximity search in SQL.* Moves the nearest-neighbor scan into the DB but leaves the one-way-first / round-trip-fallback / threshold / inaccurate-flag logic in app code anyway, because those are multi-step conditional rules, not a pure `ORDER BY abs(d - D)`. Adds a schema change (human-review gated per AGENTS.md) and an extra query in the stats hot path, for a dataset of tens of pairs that scans sub-millisecond in memory. Rejected.
- *External JSON file loaded at runtime.* Same data, worse type safety and an extra I/O path. Rejected.

**Rationale:** the dataset is small, stable, and pure data; the selection logic is bespoke. Code-resident keeps it diff-reviewable and avoids the schema-change gate.

### D2: Two datasets (`europe`, `america`), no transcontinental pairs
**Choice:** Match within one dataset only. The active dataset is fixed (initial implementation: `europe`, since the user commutes in Greece); selection of which dataset to use is a curation concern, not a per-request parameter.
**Alternatives considered:**
- *One global dataset.* Produces transcontinental matches ("Athens → New York") that are not relatable as a single drive. Rejected by the user.
- *Auto-select dataset by trip origin.* No trip-geography data exists in the schema; would require a new field. Out of scope.

### D3: n = 1, one-way first, round-trip fallback, minimize absolute error
**Choice:** For `D`, scan all pairs; the one-way candidate is the pair minimizing `|D − d|`; the round-trip candidate is the pair minimizing `|D − 2d|`. Prefer the one-way candidate when it is within threshold; otherwise use the round-trip candidate if it is within threshold; otherwise return the nearer of the two, flagged inaccurate.
**Rationale:** a *trip* is singular. The prototype showed n > 1 ("6× Athens→Tripoli" for 988 km) beats a single round-trip on raw error but is far less relatable. Capping at n = 1 and preferring the single relatable leg fixes this on real data (monthly 320–1323 km, yearly 5735 km all land on n = 1).

### D4: Static relative threshold (~12%) with an `inaccurate` flag
**Choice:** One static relative threshold `REL_THRESHOLD = 0.12`. If the chosen journey's `|D − approx| / D` exceeds it, set `inaccurate: true`; the UI renders an approximate marker (leading `≈`, muted style). Always return a journey when one exists; never suppress for accuracy alone (only for empty/null distance).
**Alternatives considered:**
- *Magnitude-dependent thresholds (e.g. tighter for small D, looser for large D).* The dataset is dense at common driving distances (200–600 km) and sparse at the extremes; a relative threshold already self-adjusts to that density. Tuning around a problem the dataset solves adds complexity for no gain. Rejected.
- *Suppress when over threshold.* Rejected by the user: "closest is better than nothing"; surface it as approximate instead.

### D5: Complete dataset built at generation time; gap-fill recorded in a generation-time report
**Choice:** The dataset is built by a generation step (`scripts/city-pairs/generate.ts`), not hand-edited per pair:
1. Seed pairs from the driving-distance inputs in issue #4: the Engineering ToolBox matrix + the EuroDrive form (EuroDrive-only cities) for `europe`, and the Mapcrow table for `america`.
2. For every EuroDrive-only city ↔ toolbox-city pair (uncovered by either matrix), compute the distance by haversine from geocoded coordinates.
3. Emit a **generation-time verification report** (`scripts/city-pairs/VERIFICATION.md` — beside the generation step, not in `src/`, not shipped to runtime) listing each calculated pair, the method, and the cities, for a human to double-check before release.
4. Commit the clean `src/backend/utils/cityPairs.ts` (no verification field on any pair).

The matcher treats all pairs identically — the report is a curation/review artifact, not a runtime behavior. The verification flag never reaches the runtime dataset.

**Alternatives considered:**
- *Verification flag on each calculated pair in `src/backend/utils/cityPairs.ts`.* Pollutes the runtime data with a curation concern; every pair then carries an unused-at-runtime field. Rejected by the user.
- *No gap-fill at all.* Leaves uncovered bands (e.g. 1500–2500 km) producing only `inaccurate` matches on real monthly/yearly totals. Rejected — coverage should be continuous; the report is how the human keeps it honest.

**Rationale:** keeps coverage continuous and the runtime data clean, while making human review of external-source fills explicit and auditable.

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

1. Generate `src/backend/utils/cityPairs.ts` via `scripts/city-pairs/generate.ts` (datasets + `matchCityPair` util) with unit tests.
2. Extend the `StatsView` `totalDistance` view field with the match result (`{ journey, inaccurate }` or `null`).
3. Compute the match inside `computeStatsView` when `currentStats.totalDistance` is non-null and the period has trips; pass `null` otherwise.
4. Render the sub-line in `StatCard` for hero distance cards only; add the `app.css` treatment.
5. Verify with `bun test`, `bun check`, and `docker build .`.

**Rollback:** revert the `StatCard` sub-line and the `computeStatsView` match attachment; the dataset and util become inert dead code — remove in a follow-up cleanup. No migration to reverse.

## Open Questions

- **Dataset selection policy.** Initial implementation hard-codes `europe` as the active dataset (the user commutes in Greece). Whether/how the active dataset is chosen (fixed config? per-vehicle? inferred later?) is deferred — it does not affect the matching algorithm, the spec, or the task breakdown, and there is no trip-geography field to infer from today.
- **Verification pass timing.** Whether the AI-agent dataset-verification pass runs as a task in this change or as a separate follow-up is deferred to the apply phase; the `needsVerification` flag is the artifact either way.