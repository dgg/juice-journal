# Spec Delta

## Purpose

Translate an aggregate trip distance into a single relatable city-pair journey (one-way or round-trip) using a static, code-resident dataset, and surface it as a comparison sub-line in the stats total-distance hero card so the number is memorable rather than abstract.

## ADDED Requirements

### Requirement: Two static city-pair datasets, no transcontinental pairs

The system SHALL provide a static city-pair dataset, resident in source, split into exactly two named datasets: `europe` and `america`. Each pair entry SHALL carry city A, city B, the one-way driving distance between them in kilometers, and the ISO-3166 alpha-2 country code for each city. No pair entry SHALL carry a verification field — the runtime dataset is clean. No pair SHALL span both datasets (no transcontinental route), so matching MAY consider all pairs from both datasets and the selected pair is always intra-continental.

#### Scenario: Datasets are disjoint by continent
- **GIVEN** the `europe` and `america` datasets
- **WHEN** any pair is inspected
- **THEN** both cities of every `europe` pair are European and both cities of every `america` pair are American

#### Scenario: No selected journey crosses continents
- **GIVEN** an aggregate distance and the combined pair pool
- **WHEN** the system selects the best city-pair journey
- **THEN** the selected pair's two cities SHALL belong to the same dataset (never one of each)

### Requirement: Single-journey matching, one-way first

The system SHALL translate an aggregate distance `D` (km, the period total distance) into a single relatable journey: one one-way leg `A → B` of distance `d`, or one round-trip `A ↔ B` of distance `2d`. It SHALL prefer the one-way leg that minimizes `|D − d|`; only when no one-way pair is within the accuracy threshold SHALL it fall back to the round-trip leg that minimizes `|D − 2d|`. No multiplier beyond a single leg (n = 1) SHALL be used. Locality SHALL NOT influence selection; the closest pair by absolute error wins.

#### Scenario: Close one-way pair is preferred
- **GIVEN** the `europe` dataset and an aggregate distance of 988 km
- **WHEN** the system matches the distance
- **THEN** it SHALL return a one-way journey of approximately 988 km (e.g. Paris → Berlin), not a round-trip, and not a multiplied leg

#### Scenario: Round-trip fallback when no close one-way exists
- **GIVEN** the `europe` dataset and an aggregate distance of 5735 km
- **WHEN** no one-way pair is within the accuracy threshold of 5735 km
- **THEN** the system SHALL return a round-trip journey `A ↔ B` whose doubled distance is closest to 5735 km (e.g. Athens ↔ Paris)

### Requirement: Static relative accuracy threshold with inaccurate flag

The system SHALL apply a single static relative accuracy threshold (approximately 12%) to the selected journey. When the best available journey's relative error `|D − approx| / D` exceeds the threshold, the system SHALL still return the nearest journey but SHALL mark it `inaccurate` so the UI can signal an approximate match. The threshold SHALL be relative, not absolute, so it scales with the magnitude of the distance compared.

#### Scenario: Within threshold is accurate
- **GIVEN** an aggregate distance of 480 km and a pair at 480 km
- **WHEN** the system matches the distance
- **THEN** the relative error is 0% and the result SHALL NOT be marked inaccurate

#### Scenario: Sparse band exceeds threshold
- **GIVEN** an aggregate distance of 100 km and the nearest pair at 85 km (15% relative error)
- **WHEN** the system matches the distance
- **THEN** the result SHALL be marked inaccurate and the UI SHALL present it as approximate

### Requirement: Complete dataset built at generation time, gap-filled via external sources

The dataset SHALL be complete at creation: seeded from the driving-distance inputs in issue #4, and filled out for uncovered distance bands by fetching external distance sources at generation time. The committed `src/backend/utils/cityPairs.ts` SHALL carry no verification field. When a city appears in only one source and a distance band is uncovered within that source, the curation SHALL supplement the dataset with calculated cross-source pairs to fill the gap. Every calculated pair SHALL be recorded in a generation-time verification report — distinct from the runtime dataset — listing the pair and the calculation method, so a human can double-check it before release. The verification flag SHALL exist only at generation time and SHALL NOT appear on the runtime dataset pairs.

#### Scenario: Committed dataset has no verification field
- **GIVEN** the generated `src/utils/cityPairs` module
- **WHEN** any pair entry is inspected at runtime
- **THEN** the pair SHALL carry only city A, city B, distance, and country codes — no verification flag

#### Scenario: Gap-filled pair is recorded in the generation-time report
- **GIVEN** a distance band uncovered within the `europe` dataset during generation
- **WHEN** a cross-dataset pair is fetched from an external source to fill the band
- **THEN** the pair SHALL be added to the runtime dataset with the clean shape AND recorded in the generation-time verification report with its source and filled band
- **AND** the report SHALL be reviewable by a human before release, separate from the runtime dataset

### Requirement: Comparison rendered in the total-distance hero card

On the stats page, the system SHALL render the matched journey as a sub-line inside the existing total-distance hero card, between the card's primary value and its label. The sub-line SHALL show both city names, each city's country flag as an emoji (native on macOS and Android), and a dashed line with a single arrow for a one-way journey or a double arrow for a round-trip. The existing hero treatment, value, unit, label, and last-period delta indicator SHALL remain unchanged.

#### Scenario: One-way journey renders with one arrow
- **GIVEN** a matched one-way journey Paris → Berlin
- **WHEN** the total-distance hero card renders
- **THEN** the sub-line SHALL show `Paris --(flag)> Berlin` with a single arrow direction

#### Scenario: Round-trip journey renders with two arrows
- **GIVEN** a matched round-trip journey Athens ↔ Paris
- **WHEN** the total-distance hero card renders
- **THEN** the sub-line SHALL show `Athens <-(flag)-(flag)-> Paris` with arrows on both ends

#### Scenario: Inaccurate match is visually marked
- **GIVEN** a match flagged inaccurate
- **WHEN** the sub-line renders
- **THEN** the UI SHALL visually mark the comparison as approximate (e.g. a leading `≈` and/or a muted style) so it is not presented as exact

### Requirement: City names in English

City names SHALL be stored and rendered in English, as authored in the dataset. The system SHALL NOT localize city names by display locale.

#### Scenario: Names render as stored
- **GIVEN** the dataset stores `Athens` and `Thessaloniki`
- **WHEN** the comparison renders
- **THEN** the names `Athens` and `Thessaloniki` appear verbatim regardless of display locale

### Requirement: Comparison suppressed for empty or null distance

When the period has no trips or the total distance is null, the system SHALL NOT render a comparison sub-line. The hero card SHALL render its existing empty state (the `--` value and the `data-empty` attribute) without the comparison.

#### Scenario: No trips in period
- **GIVEN** a selected period with no trips
- **WHEN** the total-distance hero card renders
- **THEN** no comparison sub-line SHALL appear and the card SHALL render its empty state