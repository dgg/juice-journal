import { describe, it, expect } from "bun:test"

import { City } from "./city"
import { CitySet, REL_THRESHOLD, citySet } from "./citySet"

describe("City", () => {
	it("renders a regional-indicator flag from the country code", () => {
		expect(new City("Athens", "GR").flag()).toBe("🇬🇷")
	})

	it("returns an empty flag for a malformed country code", () => {
		expect(new City("Nowhere", "X").flag()).toBe("")
	})
})

describe("CitySet", () => {
	describe("guards", () => {
		it("returns null for non-positive or non-finite distances", () => {
			const a = new City("X", "AA")
			const b = new City("Y", "BB")
			const set = new CitySet([a, b], [[a, b, 100]])
			expect(set.search(0)).toBeNull()
			expect(set.search(-5)).toBeNull()
			expect(set.search(NaN)).toBeNull()
		})

		it("returns null for an empty set", () => {
			expect(new CitySet([], []).search(500)).toBeNull()
		})

		it("rejects duplicate city names", () => {
			const a = new City("X", "AA")
			const dup = new City("X", "BB")
			expect(() => new CitySet([a, dup], [])).toThrow("duplicate city")
		})
	})

	describe("one-way first, round-trip fallback (n = 1)", () => {
		const x = new City("X", "AA")
		const y = new City("Y", "BB")
		const set = new CitySet([x, y], [[x, y, 100]])

		it("prefers the close one-way leg", () => {
			const m = set.search(104)!
			expect(m.mode).toBe("oneway")
			expect(m.approximateDistanceKm).toBe(100)
			expect(m.inaccurate).toBe(false)
		})

		it("falls back to a round-trip when no one-way is within threshold", () => {
			const m = set.search(205)!
			expect(m.mode).toBe("round")
			expect(m.approximateDistanceKm).toBe(200)
			expect(m.inaccurate).toBe(false)
		})

		it("flags the nearest leg when neither is within threshold", () => {
			const m = set.search(300)!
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

	describe("against the real city set (europe + america)", () => {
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
				const m = citySet.search(D)!
				expect(m.cityA.name).toBe(a)
				expect(m.cityB.name).toBe(b)
				expect(m.mode).toBe(mode)
				expect(m.approximateDistanceKm).toBe(approx)
				expect(m.inaccurate).toBe(inaccurate)
			})
		}
	})
})