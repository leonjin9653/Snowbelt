// The location snowman (LocationSnowman.jsx) on a snowboard, drawn with light and volume:
// this one fills the loading screen, where the small flat drawing looked thin. The light
// comes from the upper right, like the sun and moon behind him. Colours are in loading.css.
//
// Each piece is its own group, so it can fly off (rideMotion.js). The `rider-light` groups
// turn the other way from their snowball, so the light stays put while the ball tumbles.

const Stops = ({ of }) => of.map(([at, colour, opacity = 1]) => <stop key={at} offset={at} stopColor={colour} stopOpacity={opacity} />)

function Paints() {
  return (
    <defs>
      <radialGradient id="rider-ball" cx="0.64" cy="0.3" r="0.82">
        <Stops of={[[0, 'var(--ball-lit)'], [0.34, 'var(--ball)'], [0.72, 'var(--ball-shade)'], [1, 'var(--ball-deep)']]} />
      </radialGradient>
      {/* Light bounced back up from the snow, along the lower left edge */}
      <radialGradient id="rider-bounce" cx="0.6" cy="0.4" r="0.62">
        <Stops of={[[0.84, 'var(--ball-bounce)', 0], [1, 'var(--ball-bounce)', 0.85]]} />
      </radialGradient>
      <linearGradient id="rider-felt">
        <Stops of={[[0, '#171d44'], [0.3, '#28316a'], [0.7, '#4a568f'], [0.84, '#38437c'], [1, '#20285a']]} />
      </linearGradient>
      <linearGradient id="rider-ribbon">
        <Stops of={[[0, '#a3557f'], [0.66, '#f0a9c9'], [1, '#c06f98']]} />
      </linearGradient>
      <linearGradient id="rider-wool" x2="0" y2="1">
        <Stops of={[[0, '#efa6c6'], [0.5, '#d98cb3'], [1, '#a65c86']]} />
      </linearGradient>
      <linearGradient id="rider-carrot" x2="0" y2="1">
        <Stops of={[[0, '#ffab66'], [0.5, '#ee7a37'], [1, '#b9501d']]} />
      </linearGradient>
      <linearGradient id="rider-deck">
        <Stops of={[[0, '#154a88'], [0.55, '#2a76c4'], [0.85, '#4b97de'], [1, '#2a6cb4']]} />
      </linearGradient>
      <radialGradient id="rider-coal" cx="0.66" cy="0.3" r="0.8">
        <Stops of={[[0, '#6a7199'], [0.4, '#2a2f4a'], [1, '#14172b']]} />
      </radialGradient>
    </defs>
  )
}

function Ball({ name, cx, cy, r }) {
  return (
    <g className={`rider-light rider-light--${name}`}>
      <circle cx={cx} cy={cy} r={r} fill="url(#rider-ball)" />
      <circle cx={cx} cy={cy} r={r} fill="url(#rider-bounce)" />
    </g>
  )
}

function Eye({ cx }) {
  return (
    <g className="snowman__eye">
      <circle cx={cx} cy="33" r="2.1" fill="url(#rider-coal)" />
      <circle cx={cx + 0.8} cy="32.2" r="0.6" fill="#fff" />
    </g>
  )
}

export function SnowmanRider() {
  return (
    <svg className="snowman__art" viewBox="0 0 80 100" aria-hidden="true">
      <Paints />
      <g className="snowman__board">
        <path fill="url(#rider-deck)" d="M-9 86.5 Q-5.5 92 5 92.2 H75 Q85.5 92 89 86.5 Q91 87 89.8 89 Q85 96.8 75 97 H5 Q-5 96.8 -9.8 89 Q-11 87 -9 86.5 Z" />
        {/* The logo's peaks on the deck */}
        <path fill="#e4effa" d="M58 96 L65 92.8 L68 94.4 L70.5 93.2 L76 96 Z M4 96 L9.5 93.2 L12 94.4 L15 92.8 L22 96 Z" />
        <path className="rider-line" stroke="#0d2f5c" strokeWidth="1.5" d="M-9.8 89 Q-5 96.8 5 97 H75 Q85 96.8 89.8 89" />
        <path className="rider-line" stroke="#a9d2f7" strokeWidth="0.8" d="M-8 87.8 Q-4.5 92.4 5 92.6 H75 Q84.5 92.4 88 87.8" />
        <path fill="#232a52" d="M21 93.4 V90.4 Q21 88.4 23 88.4 H30 L33 93.4 Z M59 93.4 V90.4 Q59 88.4 57 88.4 H50 L47 93.4 Z" />
        <path className="rider-line" stroke="#7783b8" strokeWidth="0.9" d="M22.6 90 H30.4 M57.4 90 H49.6" />
      </g>

      <g className="snowman__body-ball">
        <g className="snowman__arm--left">
          <path className="rider-line" stroke="#4d3a2b" strokeWidth="2" d="M10.5 53.2 L6 45 M14 55 L8.4 58.4" />
          <path fill="#6b5440" d="M24 58.8 Q15 53.6 4.4 48.8 L3.2 50.8 Q13 56.4 22 63 Z" />
          <path className="rider-line" stroke="#a48567" strokeWidth="0.8" d="M22 58.6 Q14 54 6 50" />
        </g>
        <g className="snowman__arm--right">
          <path className="rider-line" stroke="#4d3a2b" strokeWidth="2" d="M70 50.6 L76.6 54 M66 53.6 L66.6 46.4" />
          <path fill="#6b5440" d="M56 58.8 Q66 51.6 75.4 44.6 L76.8 46.6 Q67.6 55 58 63 Z" />
          <path className="rider-line" stroke="#a48567" strokeWidth="0.8" d="M58 58.4 Q67 52 74.6 46" />
        </g>
        <Ball name="body" cx="40" cy="70" r="22" />
        {/* Dents where the snow was packed by hand */}
        <path className="rider-dents" d="M50 82 q4 -1 6 -5 M28 80 q2 4 6 5" />
        <path className="rider-shade rider-shade--neck" d="M26 54.5 Q31 48 40 48 Q49 48 54 54.5 Q40 64 26 54.5 Z" />
        <circle cx="41" cy="65" r="2.2" fill="url(#rider-coal)" />
        <circle cx="41" cy="75" r="2.2" fill="url(#rider-coal)" />
      </g>

      <g className="snowman__head">
        <g className="rider-scarf">
          <g className="rider-scarf rider-scarf--end">
            <path className="rider-line" stroke="#b9698f" strokeWidth="1.3" d="M-9 46.6 L-14 45 M-9.6 48.8 L-15 48.4 M-10 51 L-14.6 52" />
            <path fill="url(#rider-wool)" d="M12 46.4 Q3 48.6 -9 45 L-10.6 52 Q2 56 12 53.6 Z" />
            <path fill="#fbe4ee" d="M-4.4 46.2 L-1 46.9 L-2 53.9 L-5.8 53.2 Z M4.4 47.4 L7.6 47.2 L7.4 54.3 L3.8 54.4 Z" opacity="0.85" />
          </g>
          <path fill="url(#rider-wool)" d="M31 46.6 Q21 42.6 10.6 46.8 L10.6 54 Q21 50.6 31 54 Z" />
          <path fill="#fbe4ee" d="M17 44.9 L20.4 44.5 L20.4 51.8 L17 52.2 Z" opacity="0.85" />
        </g>
        <Ball name="head" cx="40" cy="36" r="15" />
        <path className="rider-shade rider-shade--hat" d="M26.6 29.4 Q29 22 40 21 Q51 22 53.4 29.4 Q40 32.6 26.6 29.4 Z" />
        <path fill="url(#rider-wool)" d="M26.4 45.4 Q40 53.4 53.6 45.4 Q55 48.6 53.4 51.8 Q40 60 26.6 51.8 Q25 48.6 26.4 45.4 Z" />
        <path fill="#fbe4ee" opacity="0.85" d="M31.6 48 L35 49 L34.6 55 L31.2 54 Z M45.4 49 L48.8 47.8 L49.2 53.9 L45.8 55 Z" />
        <path className="rider-line" stroke="#8f4a72" strokeWidth="0.6" opacity="0.5" d="M27 49.6 Q40 57 53 49.6" />
        <g>
          <ellipse cx="31.4" cy="38.6" rx="2.7" ry="1.7" fill="#f08fb0" opacity="0.4" />
          <ellipse cx="49.4" cy="42" rx="2.5" ry="1.6" fill="#f08fb0" opacity="0.4" />
          <g className="snowman__eyes">
            <Eye cx={35} />
            <Eye cx={45} />
          </g>
          <path className="snowman__smile" d="M34.4 42.4 Q39 46.4 45 43.2" />
          <ellipse className="snowman__oh" cx="39" cy="44.4" rx="2.4" ry="2.9" />
          <path fill="url(#rider-carrot)" d="M39.4 36.4 Q41.4 35.4 43.6 36.2 L54 39.9 Q45.6 42.6 40.6 41.6 Q38.2 39.4 39.4 36.4 Z" />
          <path className="rider-line" stroke="#a8481a" strokeWidth="0.5" d="M43.4 36.8 q0.9 1 0.6 2 M47 41 q0.5 -0.8 0.2 -1.6" />
        </g>
      </g>

      <g className="snowman__cap">
        <ellipse cx="40" cy="22.6" rx="14.4" ry="3.6" fill="#141a3e" />
        <ellipse cx="40" cy="21.9" rx="14.4" ry="3.3" fill="url(#rider-felt)" />
        <path fill="url(#rider-felt)" d="M31 21 L30.2 6.4 Q40 3.6 49.8 6.4 L49 21 Q40 24.6 31 21 Z" />
        <path fill="url(#rider-ribbon)" d="M30.7 15.6 Q40 19.2 49.3 15.6 L49 21 Q40 24.6 31 21 Z" />
        <ellipse cx="40" cy="6.3" rx="9.8" ry="2.1" fill="#4b5690" />
        {/* A little snow he hasn't brushed off */}
        <path fill="var(--ball)" d="M32.4 6 Q34 3.2 37.6 3.8 Q41 2.2 43.6 4 Q46.6 4.2 46.4 6.2 Q42 7.8 38.6 7 Q34.6 7.8 32.4 6 Z" />
      </g>
    </svg>
  )
}
