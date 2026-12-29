import { formatCm, formatTemp, formatWind, weatherIsStale } from '../../lib/format.js'
import { Fact } from './Fact.jsx'

// The latest hour of weather at the hill
export function WeatherFacts({ weather }) {
  if (!weather) return <p className="muted">No weather data yet.</p>
  const old = weatherIsStale(weather)
  return (
    <dl className="facts">
      <Fact label="Temperature" value={formatTemp(weather.temperature_c)} />
      <Fact label="Wind" value={formatWind(weather.wind_kmh)} />
      <Fact label={old ? 'Snowfall that hour' : 'Snowfall this hour'} value={formatCm(weather.snowfall_cm)} />
    </dl>
  )
}
