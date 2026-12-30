// A small snowman, drawn for snowbelt: two snowballs, a hat, a scarf and stick arms.
// He asks about location on the map (LocationSnowman.jsx) and rides a snowboard on the
// loading screen (`riding`: a board under him, and his scarf streaming behind). The body,
// head and hat are separate groups, so they can come apart in his jump (rideMotion.js).
export function Snowman({ riding = false }) {
  return (
    <svg className="snowman__art" viewBox="0 0 80 100" aria-hidden="true">
      {riding && (
        <g className="snowman__board">
          <path className="snowman__board-base" d="M-8 88 Q-4 95 5 95 H75 Q84 95 88 88" />
          <path className="snowman__board-stripe" d="M8 94.2 H72" />
        </g>
      )}
      <g className="snowman__body-ball">
        <g className="snowman__arm snowman__arm--left">
          <path d="M22 60 L4 50 M10 53 L6 45" />
        </g>
        <g className="snowman__arm snowman__arm--right">
          <path d="M58 60 L76 46 M70 51 L76 54" />
        </g>
        <circle className="snowman__ball" cx="40" cy="70" r="22" />
        <circle className="snowman__coal" cx="40" cy="64" r="2" />
        <circle className="snowman__coal" cx="40" cy="74" r="2" />
      </g>
      <g className="snowman__head">
        {riding && <path className="snowman__scarf snowman__tail" d="M29 47 Q18 41 10 47 T-8 45 L-10 52 Q-2 56 8 54 T29 53 Z" />}
        <circle className="snowman__ball" cx="40" cy="36" r="15" />
        <path
          className="snowman__scarf"
          d={`M27 46 Q40 54 53 46 L53 51 Q40 59 27 51 Z${riding ? '' : ' M45 51 L49 63 L44 64 L41 53 Z'}`}
        />
        <g className="snowman__face">
          <g className="snowman__eyes">
            <circle className="snowman__eye" cx="35" cy="33" r="1.9" />
            <circle className="snowman__eye" cx="45" cy="33" r="1.9" />
          </g>
          <path className="snowman__nose" d="M40 37 L51 39.5 L40 41 Z" />
          <path className="snowman__smile" d="M35 43 Q40 46 45 43" />
          {riding && <ellipse className="snowman__oh" cx="39" cy="45" rx="2.4" ry="3" />}
        </g>
      </g>
      <g className="snowman__cap">
        <path className="snowman__hat" d="M27 24 H53 V21 H49 V7 H31 V21 H27 Z" />
        <rect className="snowman__band" x="31" y="16" width="18" height="3" />
      </g>
    </svg>
  )
}
