export class City {
	constructor(
		readonly name: string,
		readonly country: string
	) {}

	flag(): string {
		return /^[A-Za-z]{2}$/.test(this.country)
			? this.country
					.toUpperCase()
					.replace(
						/./g,
						(c) => String.fromCodePoint(0x1f1e6 + c.charCodeAt(0) - 65)
					)
			: ""
	}
}