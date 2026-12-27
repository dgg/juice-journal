import { beforeAll, describe, expect, it, test } from "bun:test"

import { CitySet } from "./CitySet"
import { City } from "./City"

describe(CitySet.name, () => {
	let _madrid: City
	let _paris: City
	beforeAll(() => {
		_madrid = new City("Madrid", "ES")
		_paris = new City("Paris", "FR")
	})

	describe(CitySet.prototype.add.name, () => {
		test.each([
			[-2],
			[Number.POSITIVE_INFINITY],
			[Number.NEGATIVE_INFINITY],
			[Number.NaN]
		])("invalid distance '%d'", (invalid) => {
			const subject = new CitySet()
			expect(() => subject.add(_madrid, _paris, invalid)).toThrowError(RangeError)
		})
	})

	describe(CitySet.prototype.search.name, () => {
		describe("no trips", () => {
			it("null", () => {
				const subject = new CitySet()
				const relatable = subject.search(1)

				expect(relatable).toBeNull()
			})
		})

		describe("one trip", () => {
			describe("closer to one-way", () => {
				it("relatable to one-way trip", () => {
					const subject = new CitySet().add(_madrid, _paris, 1433.1)

					const oneway = subject.search(1430)

					expect(oneway).toEqual({
						distance: 1433,
						from: _madrid,
						to: _paris,
						inaccurate: false, // 1430 pretty close to 1433
						isReturn: false
					})
				})
			})
			describe("accidentally closer to one-way", () => {
				it("relatable to inaccurate one-way trip", () => {
					const subject = new CitySet().add(_madrid, _paris, 1433.1)

					const oneway = subject.search(50)

					expect(oneway).toEqual({
						distance: 1433,
						from: _madrid,
						to: _paris,
						inaccurate: true, // 50 is quite far away from 1433 but there is nothing better
						isReturn: false
					})
				})
			})
			describe("closer to return", ()=> {
				const subject = new CitySet().add(_madrid, _paris, 1433.1)

				const oneway = subject.search(3000)

				expect(oneway).toEqual({
					distance: 2866,
					from: _madrid,
					to: _paris,
					inaccurate: false, // 3000 is close enough to 2866
					isReturn: true
				})
			})
			describe("accidentally closer to return", () => {
				it("relatable to inaccurate return trip", () => {
					const subject = new CitySet().add(_madrid, _paris, 1433.1)

					const oneway = subject.search(6000)

					expect(oneway).toEqual({
						distance: 2866,
						from: _madrid,
						to: _paris,
						inaccurate: true, // 6k is a lot more than <3k but there is nothing better
						isReturn: true
					})
				})
			})
		})

		describe("two trips", ()=> {
			let _barcelona: City
			beforeAll(()=> {
				_barcelona = new City("Barcelona", "ES")
			})

			describe("close to one-way", ()=> {
				it("relatable to one-way trip", () => {
					const subject = new CitySet()
						.add(_madrid, _paris, 1433.1) // 2866 return
						.add(_barcelona, _paris, 830.2) // 1660 return

					const oneway = subject.search(800)

					expect(oneway).toEqual({
						distance: 830,
						from: _barcelona,
						to: _paris,
						inaccurate: false, // 800 ~830
						isReturn: false
					})
				})
			})
			describe("accidentally closer to one-way", () => {
				it("relatable to inaccurate one-way trip", () => {
					const subject = new CitySet()
						.add(_madrid, _paris, 1433.1) // 2866 return
						.add(_barcelona, _paris, 830.2) // 1660 return

					const oneway = subject.search(50)

					expect(oneway).toEqual({
						distance: 830,
						from: _barcelona,
						to: _paris,
						inaccurate: true, // 50 is quite far away from 830 but there is nothing better
						isReturn: false
					})
				})
			})
			describe("close to return", () => {
				it("relatable to return trip", () => {
					const subject = new CitySet()
						.add(_madrid, _paris, 1433.1) // 2866 return
						.add(_madrid, _barcelona, 504.2) // 1008 return

					const return_ = subject.search(1100)

					expect(return_).toEqual({
						distance: 1008,
						from: _madrid,
						to: _barcelona,
						inaccurate: false, // 1100 ~1008
						isReturn: true
					})
				})
			})
			describe("accidentally closer to return", () => {
				it("relatable to inaccurate return trip", () => {
					const subject = new CitySet()
						.add(_madrid, _paris, 1433.1) // 2866 return
						.add(_madrid, _barcelona, 504.2) // 1008 return

					const oneway = subject.search(6000)

					expect(oneway).toEqual({
						distance: 2866,
						from: _madrid,
						to: _paris,
						inaccurate: true, // 6k is a lot more than <3k but there is nothing better
						isReturn: true
					})
				})
			})
		})
	})
})
