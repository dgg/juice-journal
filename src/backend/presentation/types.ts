import type { RelatableTrip } from "./stats/relatable/CitySet"

export interface StatWithDelta {
	value: number | null
	prev: number | null
}

export interface DistanceStat extends StatWithDelta {
	comparison?: RelatableTrip | null
}
