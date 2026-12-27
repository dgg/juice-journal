const COUNTRY_SPEC = /^[A-Z]{2}$/

export class City {
	constructor(
		readonly name: string,
		readonly country: string
	) {
		if (!COUNTRY_SPEC.test(country)) {
			throw new Error(`'${country}' is not a valid country`)
		}
	}

	get flag(): string {
		return this.country.replace(/./g, (c) =>
			String.fromCodePoint(0x1f1e6 + c.charCodeAt(0) - 65)
		)
	}
}
