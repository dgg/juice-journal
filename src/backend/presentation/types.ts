import type { CityPairMatch } from "../utils/matchCityPair"

export interface StatWithDelta {
	value: number | null
	prev: number | null
}

export interface DistanceStat extends StatWithDelta {
	comparison?: CityPairMatch | null
}
