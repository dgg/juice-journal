import { describe, it, expect } from "bun:test"

import { CityPairs } from "./CityPairs"

describe("CityPairs", () => {
	describe("search", () => {
		const cases: Array<[number, string, string, "oneway" | "round", number, boolean]> = [
			[320, "Brussels", "London", "oneway", 320, false],
			[1204, "Berlin", "Glasgow", "oneway", 1204, false],
			[988, "Berlin", "Le Havre", "oneway", 988, false],
			[480, "Düsseldorf", "London", "oneway", 480, false],
			[866, "Dortmund", "Nice", "oneway", 869, false],
			[1323, "Luxembourg", "Stockholm", "oneway", 1324, false],
			[5735, "Bridgetown", "Phoenix", "oneway", 5745, false],
			[100, "Liverpool", "Sheffield", "oneway", 100, false],
			[400, "Genoa", "Rome", "oneway", 402, false]
		]
		for (const [D, from, to, mode, distance, inaccurate] of cases) {
			it(`${D} km -> ${from} ${mode} ${to}`, () => {
				const m = CityPairs.search(D)!
				expect(m.from.name).toBe(from)
				expect(m.to.name).toBe(to)
				expect(m.isReturn).toBe(mode === "round")
				expect(m.distance).toBe(distance)
				expect(m.inaccurate).toBe(inaccurate)
			})
		}

		it("throws for non-positive distance", () => {
			expect(() => CityPairs.search(0)).toThrow(RangeError)
			expect(() => CityPairs.search(-5)).toThrow(RangeError)
		})

		it("throws for NaN", () => {
			expect(() => CityPairs.search(NaN)).toThrow(RangeError)
		})
	})
})