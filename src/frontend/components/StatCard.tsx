import type { FC } from "hono/jsx"
import { formatNumber } from "../format"
import { Delta } from "./Delta"

import type { CityPairMatch } from "../../backend/utils/matchCityPair"

interface Stat {
	label: string
	value: number | null
	unit: string
	delta?: number | null
	deltaUnit?: string
	displayValue?: string | null
	icon?: string
	period?: "week" | "month" | "year"
	comparison?: CityPairMatch | null
}

const countryFlag = (code: string): string =>
	/^[A-Za-z]{2}$/.test(code)
		? code
				.toUpperCase()
				.replace(
					/./g,
					(c) => String.fromCodePoint(0x1f1e6 + c.charCodeAt(0) - 65)
				)
		: ""

const CityComparison: FC<{ match: CityPairMatch }> = ({ match }) => {
	const leg = match.mode === "oneway" ? "──▶" : "◀──▶"
	const accessible = `${match.cityA} to ${match.cityB}${match.mode === "round" ? " and back" : ""}, about ${match.approximateDistanceKm} kilometers`
	return (
		<p
			class={`city-comparison${match.inaccurate ? " city-comparison--approximate" : ""}`}
			title={accessible}
		>
			{match.inaccurate ? <span aria-hidden="true">≈ </span> : null}
			<span class="city-comparison__city">
				<span aria-hidden="true">{countryFlag(match.countryA)}</span>{" "}
				{match.cityA}
			</span>
			<span class="city-comparison__leg" aria-hidden="true">
				{leg}
			</span>
			<span class="city-comparison__city">
				{match.cityB}{" "}
				<span aria-hidden="true">{countryFlag(match.countryB)}</span>
			</span>
		</p>
	)
}

export const StatCard: FC<{ stat: Stat; hero?: boolean }> = ({ stat, hero }) => {
	const hasValue = stat.value !== null
	const formatted =
		stat.displayValue ??
		(hasValue ? formatNumber(stat.value, hero ? 1 : 0) : "--")

	return (
		<article
			class={`stat-card${hero ? " stat-card--hero" : ""}`}
			{...(hero && !hasValue ? { "data-empty": "" } : {})}
		>
			<p class="stat-card__value">
				<data value={stat.value ?? ""}>{formatted}</data>{" "}
				<small>{stat.unit}</small>
			</p>
			{stat.comparison && hasValue ? (
				<CityComparison match={stat.comparison} />
			) : null}
			<small class="stat-card__label">
				{stat.icon && (
					<span class={`icon-${stat.icon}`} aria-hidden="true"></span>
				)}{" "}
				{stat.label}
			</small>
			{stat.delta !== undefined && (
				<Delta
					value={stat.delta}
				/>
			)}
		</article>
	)
}
