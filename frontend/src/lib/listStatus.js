import { factsFor } from '../data/resortFacts.js'
import { heldStatusOf } from './format.js'

// A hill's status on the map, in the list and in its panel. Resort pages have the hill's
// facts already, so they call heldStatusOf themselves and don't load everyone's facts.
export const listStatus = (resort) => heldStatusOf(resort, Boolean(factsFor(resort.slug)?.reportNote))
