import { snowLevel } from '../lib/snowLevel.js'
import letters from '../lib/snowLetters.json'

// A resort name with snow on top of its letters. Long names wrap between words.
// snowLetters.json holds one drift per letter, drawn for Jost 600 with letter-spacing
// -0.01em and kerning off (set in effects.css). Any other font or weight won't line up.
// `open` turns the name gold at night (gold means open, D23).
export function SnowyName({ name, cm, open = false }) {
  const level = snowLevel(cm)
  return (
    <span className={open ? 'snowy-name snowy-name--open' : 'snowy-name'}>
      {name.split(' ').map((word, i) => (
        <span key={i}>
          {i > 0 && ' '}
          <span className="snowy-name__word">
            {word}
            {level && <Drift word={word} level={level} />}
          </span>
        </span>
      ))}
    </span>
  )
}

// 100 units in the drawing = the font size
function Drift({ word, level }) {
  let x = 0
  const drifts = [...word].map((letter, i) => {
    const data = letters[letter]
    if (!data) return null
    const at = x
    x += data.width - 1 // the -0.01em letter-spacing
    const [snow, shade] = data[level]
    return (
      <g key={i} transform={`translate(${at} 0)`}>
        <path d={snow} className="snowy-name__snow" />
        <path d={shade} className="snowy-name__shade" />
      </g>
    )
  })
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true">
      {drifts}
    </svg>
  )
}
