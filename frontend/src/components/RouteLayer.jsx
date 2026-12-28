import { useState } from 'react'
import { Circle, Pane, Polyline, Tooltip } from 'react-leaflet'
import { useReducedMotion } from '../lib/useReducedMotion.js'
import { useTheme } from '../lib/useTheme.js'

// The rounded location can be up to about 600 m off, so the start is a soft circle
const ABOUT_HERE_M = 650

const token = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim()

// On the map once location is on: a soft "You're about here" circle and, when a resort
// is open, the road route to it, drawn from the visitor towards the resort. The view
// doesn't move for it (Leon's choice); the panel gives the time and distance.
export function RouteLayer({ origin, route }) {
  useTheme() // re-render when the theme changes, so the colours below follow it
  const reduced = useReducedMotion()
  // Leaflet needs real colours, not CSS variables, so read the theme's tokens
  const colours = { line: token('--route'), edge: token('--route-edge') }
  // Give the line's SVG path a length of 1, so CSS can draw it in from start to end
  const [drawn] = useState(() => ({
    add: (event) => event.target.getElement()?.setAttribute('pathLength', '1'),
  }))

  if (!origin) return null
  return (
    <Pane name="route" style={{ zIndex: 430, pointerEvents: 'none' }}>
      <Circle
        center={[origin.lat, origin.lng]}
        radius={ABOUT_HERE_M}
        pathOptions={{ color: colours.line, weight: 1.5, dashArray: '4 4', fillColor: colours.line, fillOpacity: 0.14 }}
        interactive={false}
      >
        <Tooltip permanent direction="top" offset={[0, -10]} className="about-here">
          You’re about here
        </Tooltip>
      </Circle>
      {route && (
        <>
          <Polyline
            key={`edge-${route.slug}`}
            positions={route.line}
            pathOptions={{ color: colours.edge, weight: 8, opacity: 0.85, lineCap: 'round', lineJoin: 'round', className: reduced ? '' : 'route-draw' }}
            eventHandlers={drawn}
            interactive={false}
          />
          <Polyline
            key={`line-${route.slug}`}
            positions={route.line}
            pathOptions={{ color: colours.line, weight: 4, lineCap: 'round', lineJoin: 'round', className: reduced ? '' : 'route-draw' }}
            eventHandlers={drawn}
            interactive={false}
          />
        </>
      )}
    </Pane>
  )
}
