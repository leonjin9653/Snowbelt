import L from 'leaflet'
import { useMemo } from 'react'
import { Marker } from 'react-leaflet'
import { flakesHtml } from '../lib/flakes.js'
import { snowIntensity, weatherIsStale } from '../lib/format.js'

const FLAKES = { light: 14, moderate: 26, heavy: 44 }

function snowIcon(intensity) {
  return L.divIcon({
    className: 'snow-icon',
    iconSize: [0, 0],
    html: `<span class="snowfall snowfall--${intensity}">${flakesHtml(FLAKES[intensity])}</span>`,
  })
}

// Extra falling snow around every resort where the latest hour of weather has snowfall,
// on top of the gentle snow over the whole map (MapWeather.jsx).
// Only shows snow we have data for: our own Open-Meteo observations, and only
// while that hour is recent (an old reading isn't "snowing now").
export function SnowLayer({ resorts }) {
  const snowing = useMemo(
    () =>
      resorts
        .filter((r) => r.weather && !weatherIsStale(r.weather))
        .map((r) => ({ resort: r, intensity: snowIntensity(r.weather.snowfall_cm) }))
        .filter((s) => s.intensity),
    [resorts],
  )
  const icons = useMemo(
    () => Object.fromEntries(Object.keys(FLAKES).map((k) => [k, snowIcon(k)])),
    [],
  )

  return snowing.map(({ resort, intensity }) => (
    <Marker
      key={`snow-${resort.slug}`}
      position={[resort.latitude, resort.longitude]}
      icon={icons[intensity]}
      interactive={false}
      keyboard={false}
      zIndexOffset={-1000}
    />
  ))
}
