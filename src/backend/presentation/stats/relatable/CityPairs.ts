import { CitySet } from "./CitySet"
import { americanize } from "./Americas"
import { europeize } from "./Europe"

export const CityPairs = europeize(americanize(new CitySet()))
