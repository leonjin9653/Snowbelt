// The desktop sidebar's width, which visitors can drag, and whether it is hidden.
// Both are remembered on this device (localStorage).
import { read, write } from './remember.js'

export const MIN_WIDTH = 300
export const MAX_WIDTH = 560
export const DEFAULT_WIDTH = 380
export const KEY_STEP = 20 // px per arrow key press on the resize handle

const WIDTH_KEY = 'snowbelt-sidebar-width'
const HIDDEN_KEY = 'snowbelt-sidebar-hidden'

export const clampWidth = (width) => Math.round(Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, width)))

// What an arrow, Home or End key does to the width; null for any other key
export function widthAfterKey(width, key) {
  if (key === 'ArrowLeft') return clampWidth(width - KEY_STEP)
  if (key === 'ArrowRight') return clampWidth(width + KEY_STEP)
  if (key === 'Home') return MIN_WIDTH
  if (key === 'End') return MAX_WIDTH
  return null
}

export function readWidth() {
  const saved = Number(read(WIDTH_KEY))
  return saved ? clampWidth(saved) : DEFAULT_WIDTH
}

export const saveWidth = (width) => write(WIDTH_KEY, String(clampWidth(width)))
export const readHidden = () => read(HIDDEN_KEY) === 'yes'
export const saveHidden = (hidden) => write(HIDDEN_KEY, hidden ? 'yes' : 'no')

// The sources note under the map, which visitors can close (the credits stay on the map)
const NOTE_KEY = 'snowbelt-sources-note-hidden'
export const readNoteHidden = () => read(NOTE_KEY) === 'yes'
export const saveNoteHidden = () => write(NOTE_KEY, 'yes')

// The snowman who asks about location: once answered (either way), he doesn't come back
const SNOWMAN_KEY = 'snowbelt-snowman-asked'
export const readSnowmanAsked = () => read(SNOWMAN_KEY) === 'yes'
export const saveSnowmanAsked = () => write(SNOWMAN_KEY, 'yes')
