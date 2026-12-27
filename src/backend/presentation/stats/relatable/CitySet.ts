import type { City } from "./City"

class Trip {
	public readonly return: number

	constructor(
		readonly from: City,
		readonly to: City,
		readonly oneway: number
	) {
		if (!Number.isFinite(oneway) || oneway <= 0) {
			throw new RangeError("distance must be a positive number")
		}
		this.return = 2 * oneway
	}
}

interface Approximation {
	trip: Trip
	diff: number
}

class Candidate {
	static readonly RELATIVE_THRESHOLD = 0.12

	readonly #from: City | null = null
	get from(): City | null {
		return this.#from
	}
	readonly #to: City | null = null
	get to(): City | null {
		return this.#to
	}
	#oneway: Approximation | null = null
	get oneway(): Approximation | null {
		return this.#oneway
	}
	#return: Approximation | null = null
	get return(): Approximation | null {
		return this.#return
	}

	constructor(readonly distance: number) {
		if (!Number.isFinite(distance) || distance <= 0) {
			throw new RangeError("distance must be a positive number")
		}
	}

	consider(trip: Trip): void {
		const onewayDiff = Math.abs(this.distance - trip.oneway)
		if (this.#oneway === null || onewayDiff < this.#oneway.diff) {
			this.#oneway = { trip, diff: onewayDiff }
		}
		const returnDiff = Math.abs(this.distance - trip.return)
		if (this.#return === null || returnDiff < this.#return.diff) {
			this.#return = { trip, diff: returnDiff }
		}
	}

	choose(): RelatableTrip | null {
		const threshold = Candidate.RELATIVE_THRESHOLD * this.distance

		if (this.#oneway === null || this.#return === null) {
			return null
		}
		if (this.#oneway.diff <= threshold) {
			return {
				from: this.#oneway.trip.from,
				to: this.#oneway.trip.to,
				distance: Math.round(this.#oneway.trip.oneway),
				inaccurate:
					this.#oneway.diff / this.distance > Candidate.RELATIVE_THRESHOLD,
				isReturn: false
			}
		} else if (this.#return.diff <= threshold) {
			return {
				from: this.#return.trip.from,
				to: this.#return.trip.to,
				distance: Math.round(this.#return.trip.return),
				inaccurate:
					this.#return.diff / this.distance > Candidate.RELATIVE_THRESHOLD,
				isReturn: true
			}
		} else if (this.#oneway.diff <= this.#return.diff) {
			return {
				from: this.#oneway.trip.from,
				to: this.#oneway.trip.to,
				distance: Math.round(this.#oneway.trip.oneway),
				inaccurate:
					this.#oneway.diff / this.distance > Candidate.RELATIVE_THRESHOLD,
				isReturn: false
			}
		} else {
			return {
				from: this.#return.trip.from,
				to: this.#return.trip.to,
				distance: Math.round(this.#return.trip.return),
				inaccurate:
					this.#return.diff / this.distance > Candidate.RELATIVE_THRESHOLD,
				isReturn: true
			}
		}
	}
}

export interface RelatableTrip {
	from: City
	to: City
	distance: number
	isReturn: boolean
	inaccurate: boolean
}

export class CitySet {
	readonly #trips: Trip[] = []

	public add(from: City, to: City, distance: number): CitySet {
		this.#trips.push(new Trip(from, to, distance))
		return this
	}

	public search(distance: number): RelatableTrip | null {
		const candidate = new Candidate(distance)
		for (const trip of this.#trips) {
			candidate.consider(trip)
		}
		return candidate.choose()
	}
}
