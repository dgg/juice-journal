import { describe, it, expect } from "bun:test"

import { City } from "./City"

describe(City.name, ()=> {
	describe("ctor", ()=> {
		describe("no ISO two letter code", ()=> {
			it ("error", ()=> {
				expect(()=> new City("Madrid", "ESP")).toThrowError("'ESP'")
			})
		})

		describe("lowercase code", ()=> {
			it("throws", ()=> {
				expect(() => new City("Madrid", "es")).toThrowError('es')
			})
		})

		describe("2-letter ISO code country", ()=> {
			it("created instance", ()=> {
				const madrid = new City("Madrid", "ES")

				expect(madrid.country).toEqual("ES")
				expect(madrid.name).toEqual("Madrid")
			})
		})
	})

	describe("flag", ()=> {
		it("returns unicode flag", ()=> {
			const madrid = new City("Madrid", "ES")

			expect(madrid.flag).toEqual("🇪🇸")
		})
	})
})
