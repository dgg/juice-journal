import type { CityPair } from "./cityPairs"

export const REL_THRESHOLD = 0.12

export type MatchMode = "oneway" | "round"

export interface CityPairMatch {
	cityA: string
	countryA: string
	cityB: string
	countryB: string
	mode: MatchMode
	approximateDistanceKm: number
	inaccurate: boolean
}

interface Candidate {
	pair: CityPair
	error: number
	approx: number
	mode: MatchMode
}

export function matchCityPair(distanceKm: number, pairs: CityPair[]): CityPairMatch | null {
	if (!isFinite(distanceKm) || distanceKm <= 0 || pairs.length === 0) return null

	let oneWay: Candidate | null = null
	let round: Candidate | null = null
	for (const pair of pairs) {
		const d = pair.distanceKm
		const oneErr = Math.abs(distanceKm - d)
		if (oneWay === null || oneErr < oneWay.error) {
			oneWay = { pair, error: oneErr, approx: d, mode: "oneway" }
		}
		const roundErr = Math.abs(distanceKm - 2 * d)
		if (round === null || roundErr < round.error) {
			round = { pair, error: roundErr, approx: 2 * d, mode: "round" }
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
		cityA: chosen.pair.a,
		countryA: chosen.pair.countryA,
		cityB: chosen.pair.b,
		countryB: chosen.pair.countryB,
		mode: chosen.mode,
		approximateDistanceKm: Math.round(chosen.approx),
		inaccurate: chosen.error / distanceKm > REL_THRESHOLD
	}
}
