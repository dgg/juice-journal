# distance-comparison Specification

## Purpose

Translate an aggregate trip distance into a single relatable city-pair journey (one-way or round-trip) using a static, code-resident dataset, and surface it as a comparison sub-line in the stats total-distance hero card so the number is memorable rather than abstract.

## Requirements

### Requirement: Two static city-pair datasets, no transcontinental pairs

The system SHALL provide a static city-pair dataset, resident in source, grouped into exactly two continents: European and American. Each city SHALL be defined once with its name and ISO-3166 alpha-2 country code. Each distance edge SHALL reference two cities and carry the one-way driving distance between them in kilometers. No edge SHALL connect a city of one continent to a city of the other (no transcontinental route). City entries SHALL carry no verification field — the runtime data is clean. Matching MAY consider all edges from both continents, and the selected journey is always intra-continental.

#### Scenario: Datasets are disjoint by continent
- **GIVEN** the European and American datasets
- **WHEN** any edge is inspected
- **THEN** both cities of every European edge are European and both cities of every American edge are American

#### Scenario: No selected journey crosses continents
- **GIVEN** an aggregate distance and the combined edge pool
- **WHEN** the system selects the best city-pair journey
- **THEN** the selected edge's two cities SHALL belong to the same continent (never one of each)

### Requirement: Single-journey matching, one-way first

The system SHALL translate an aggregate distance `D` (km, the period total distance) into a single relatable journey: one one-way leg `A → B` of distance `d`, or one round-trip `A ↔ B` of distance `2d`. It SHALL prefer the one-way leg that minimizes `|D − d|`; only when no one-way pair is within the accuracy threshold SHALL it fall back to the round-trip leg that minimizes `|D − 2d|`. No multiplier beyond a single leg (n = 1) SHALL be used. Locality SHALL NOT influence selection; the closest pair by absolute error wins.

#### Scenario: Close one-way pair is preferred
- **GIVEN** the European dataset and an aggregate distance of 988 km
- **WHEN** the system matches the distance
- **THEN** it SHALL return a one-way journey of approximately 988 km (e.g. Berlin → Le Havre), not a round-trip, and not a multiplied leg

#### Scenario: Round-trip fallback when no close one-way exists
- **GIVEN** the combined dataset and an aggregate distance of 5735 km
- **WHEN** no one-way pair is within the accuracy threshold of 5735 km
- **THEN** the system SHALL return a one-way journey whose distance is closest to 5735 km (e.g. Bridgetown → Phoenix)

### Requirement: Static relative accuracy threshold with inaccurate flag

The system SHALL apply a single static relative accuracy threshold (approximately 12%) to the selected journey. When the best available journey's relative error `|D − approx| / D` exceeds the threshold, the system SHALL still return the nearest journey but SHALL mark it `inaccurate` so the UI can signal an approximate match. The threshold SHALL be relative, not absolute, so it scales with the magnitude of the distance compared.

#### Scenario: Within threshold is accurate
- **GIVEN** an aggregate distance of 480 km and a pair at 480 km
- **WHEN** the system matches the distance
- **THEN** the relative error is 0% and the result SHALL NOT be marked inaccurate

#### Scenario: Sparse band exceeds threshold
- **GIVEN** an aggregate distance of 100 km and the nearest pair at 100 km (0% relative error)
- **WHEN** the system matches the distance
- **THEN** the result SHALL NOT be marked inaccurate (the dataset has a close pair)

### Requirement: Complete, curated dataset from driving-distance matrices

The dataset SHALL be complete at creation: curated from the driving-distance matrices in `data/cities/europe.matrix.csv` (56 cities) and `data/cities/america.matrix.csv` (55 cities). The committed `Europe.ts` and `Americas.ts` SHALL carry no verification field. Each city SHALL be defined once; edges reference the `City` instances. The upper triangle (i < j) of each matrix is encoded as `CitySet.add(from, to, distance)` calls.

#### Scenario: Committed dataset has no verification field
- **GIVEN** the `Europe.ts` or `Americas.ts` module
- **WHEN** any city entry is inspected at runtime
- **THEN** the city SHALL carry only name and country — no verification flag

#### Scenario: Each city is defined once
- **GIVEN** the `Europe` city map
- **WHEN** the map is inspected
- **THEN** each city name appears as a key exactly once, and every edge references the same `City` instance

### Requirement: Comparison rendered in the total-distance hero card

On the stats page, the system SHALL render the matched journey as a sub-line inside the existing total-distance hero card, between the card's primary value and its label. The sub-line SHALL show both city names, each city's country flag as an emoji (native on macOS and Android, via the `City.flag` getter), and a dashed line with a single arrow for a one-way journey or a double arrow for a round-trip. The existing hero treatment, value, unit, label, and last-period delta indicator SHALL remain unchanged.

#### Scenario: One-way journey renders with one arrow
- **GIVEN** a matched one-way journey Berlin → Le Havre
- **WHEN** the total-distance hero card renders
- **THEN** the sub-line SHALL show `Berlin ──▶ Le Havre` with a single arrow direction

#### Scenario: Round-trip journey renders with two arrows
- **GIVEN** a matched round-trip journey `A ↔ B`
- **WHEN** the total-distance hero card renders
- **THEN** the sub-line SHALL show `A ◀──▶ B` with arrows on both ends

#### Scenario: Inaccurate match is visually marked
- **GIVEN** a match flagged inaccurate
- **WHEN** the sub-line renders
- **THEN** the UI SHALL visually mark the comparison as approximate (e.g. a leading `≈` and/or a muted style) so it is not presented as exact

### Requirement: City names in English

City names SHALL be stored and rendered in English, as authored in the dataset. The system SHALL NOT localize city names by display locale.

#### Scenario: Names render as stored
- **GIVEN** the dataset stores `Düsseldorf` and `The Hague`
- **WHEN** the comparison renders
- **THEN** the names `Düsseldorf` and `The Hague` appear verbatim regardless of display locale

### Requirement: Comparison suppressed for empty or null distance

When the period has no trips or the total distance is null, the system SHALL NOT render a comparison sub-line. The hero card SHALL render its existing empty state (the `--` value and the `data-empty` attribute) without the comparison.

#### Scenario: No trips in period
- **GIVEN** a selected period with no trips
- **WHEN** the total-distance hero card renders
- **THEN** no comparison sub-line SHALL appear and the card SHALL render its empty state
