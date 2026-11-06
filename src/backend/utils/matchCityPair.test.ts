import { describe, it, expect } from "bun:test"

import { europe, america, type CityPair } from "./cityPairs"
import { matchCityPair, REL_THRESHOLD } from "./matchCityPair"

const pair = (a: string, b: string, distanceKm: number): CityPair => ({
	a,
	b,
	distanceKm,
	countryA: "AA",
	countryB: "BB"
})

describe("matchCityPair", () => {
	describe("guards", () => {
		it("returns null for non-positive or non-finite distances", () => {
			expect(matchCityPair(0, [pair("X", "Y", 100)])).toBeNull()
			expect(matchCityPair(-5, [pair("X", "Y", 100)])).toBeNull()
			expect(matchCityPair(NaN, [pair("X", "Y", 100)])).toBeNull()
		})

		it("returns null for an empty pool", () => {
			expect(matchCityPair(500, [])).toBeNull()
		})
	})

	describe("one-way first, round-trip fallback (n = 1)", () => {
		const pool = [pair("X", "Y", 100)]

		it("prefers the close one-way leg", () => {
			const m = matchCityPair(104, pool)!
			expect(m.mode).toBe("oneway")
			expect(m.approximateDistanceKm).toBe(100)
			expect(m.inaccurate).toBe(false)
		})

		it("falls back to a round-trip when no one-way is within threshold", () => {
			const m = matchCityPair(205, pool)!
			expect(m.mode).toBe("round")
			expect(m.approximateDistanceKm).toBe(200)
			expect(m.inaccurate).toBe(false)
		})

		it("flags the nearest leg when neither is within threshold", () => {
			const m = matchCityPair(300, pool)!
			expect(m.mode).toBe("round")
			expect(m.approximateDistanceKm).toBe(200)
			expect(m.inaccurate).toBe(true)
		})
	})

	describe("threshold is relative", () => {
		it(`exposes REL_THRESHOLD = ${REL_THRESHOLD}`, () => {
			expect(REL_THRESHOLD).toBe(0.12)
		})
	})

	describe("against the real datasets (europe + america)", () => {
		const pool = [...europe, ...america]
		const cases: Array<[number, string, string, "oneway" | "round", number, boolean]> = [
			[320, "Copenhagen", "Hamburg", "oneway", 321, false],
			[1204, "Munich", "Copenhagen", "oneway", 1204, false],
			[988, "Liverpool", "Stuttgart", "oneway", 987, false],
			[480, "Lyon", "Paris", "oneway", 481, false],
			[866, "Stuttgart", "London", "oneway", 866, false],
			[1323, "Marseille", "Amsterdam", "oneway", 1323, false],
			[5735, "Guatemala City", "Santiago", "oneway", 5741, false],
			[100, "Rotterdam", "Antwerp", "oneway", 100, false],
			[400, "Strasbourg", "Cologne", "oneway", 402, false]
		]
		for (const [D, a, b, mode, approx, inaccurate] of cases) {
			it(`${D} km -> ${a} ${mode} ${b}`, () => {
				const m = matchCityPair(D, pool)!
				expect(m.cityA).toBe(a)
				expect(m.cityB).toBe(b)
				expect(m.mode).toBe(mode)
				expect(m.approximateDistanceKm).toBe(approx)
				expect(m.inaccurate).toBe(inaccurate)
			})
		}
	})
})
