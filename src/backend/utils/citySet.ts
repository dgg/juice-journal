import { type City } from "./city"
import {
	americanCities,
	americanEdges,
	europeanCities,
	europeanEdges
} from "./cityPairs"

export const REL_THRESHOLD = 0.12

export type MatchMode = "oneway" | "round"

export interface CityPairMatch {
	cityA: City
	cityB: City
	mode: MatchMode
	approximateDistanceKm: number
	inaccurate: boolean
}

interface Edge {
	a: City
	b: City
	km: number
}

interface Candidate {
	edge: Edge
	error: number
	approx: number
	mode: MatchMode
}

export class CitySet {
	readonly #cities: City[]
	readonly #edges: Edge[]

	constructor(cities: City[], edges: Array<[City, City, number]>) {
		const names = new Set<string>()
		for (const city of cities) {
			if (names.has(city.name)) {
				throw new Error(`duplicate city in CitySet: ${city.name}`)
			}
			names.add(city.name)
		}
		this.#cities = cities
		this.#edges = edges.map(([a, b, km]) => ({ a, b, km }))
	}

	get cities(): readonly City[] {
		return this.#cities
	}

	search(distanceKm: number): CityPairMatch | null {
		if (!Number.isFinite(distanceKm) || distanceKm <= 0 || this.#edges.length === 0) {
			return null
		}

		let oneWay: Candidate | null = null
		let round: Candidate | null = null
		for (const edge of this.#edges) {
			const oneError = Math.abs(distanceKm - edge.km)
			if (oneWay === null || oneError < oneWay.error) {
				oneWay = { edge, error: oneError, approx: edge.km, mode: "oneway" }
			}
			const roundError = Math.abs(distanceKm - 2 * edge.km)
			if (round === null || roundError < round.error) {
				round = { edge, error: roundError, approx: 2 * edge.km, mode: "round" }
			}
		}

		const threshold = REL_THRESHOLD * distanceKm
		const chosen =
			oneWay!.error <= threshold
				? oneWay!
				: round!.error <= threshold
					? round!
					: oneWay!.error <= round!.error
						? oneWay!
						: round!

		return {
			cityA: chosen.edge.a,
			cityB: chosen.edge.b,
			mode: chosen.mode,
			approximateDistanceKm: Math.round(chosen.approx),
			inaccurate: chosen.error / distanceKm > REL_THRESHOLD
		}
	}
}

export const citySet = new CitySet(
	[...europeanCities, ...americanCities],
	[...europeanEdges, ...americanEdges]
)