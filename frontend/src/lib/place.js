// Where the visitor said they are, and whether the snowman has asked (D30).
// The point is already rounded to about 1 km (findMe.js). It stays in this tab only, and
// the browser drops it when the tab closes, so a reload or a full resort page doesn't
// have to ask again. Phones can show their own permission question after every reload.
import { forget, read, write } from './remember.js'

const TAB = 'sessionStorage'
const PLACE_KEY = 'snowbelt-place'
const SHOWN_KEY = 'snowbelt-snowman-shown'
const ANSWERED_KEY = 'snowbelt-snowman-answered'

// The saved {lat, lng}, or null. Anything that isn't a point on Earth is ignored.
export function savedPlace() {
  try {
    const { lat, lng } = JSON.parse(read(PLACE_KEY, TAB))
    const real = Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180
    return real ? { lat, lng } : null
  } catch {
    return null
  }
}

export const savePlace = ({ lat, lng }) => write(PLACE_KEY, JSON.stringify({ lat, lng }), TAB)
export const forgetPlace = () => forget(PLACE_KEY, TAB)

// The snowman asks until he gets an answer, and at most once per tab
export const snowmanHasAsked = () =>
  read(ANSWERED_KEY) === 'yes' || read(SHOWN_KEY, TAB) === 'yes' || savedPlace() !== null
export const saveSnowmanShown = () => write(SHOWN_KEY, 'yes', TAB)
export const saveSnowmanAnswered = () => write(ANSWERED_KEY, 'yes')
