import { dailySummaries, forecastAgeText, formatCm, formatTemp, formatWind } from '../../lib/format.js'

// The next 3 days, one row each (the map's panel)
export function Forecast({ forecast, fetchedAt }) {
  const days = dailySummaries(forecast)
  if (days.length === 0) return <p className="muted">No forecast yet.</p>
  const age = forecastAgeText(fetchedAt)
  return (
    <>
      {age && <p className="muted">{age}</p>}
      <table className="forecast">
        <thead>
          <tr>
            <th scope="col">Day</th>
            <th scope="col">Snow</th>
            <th scope="col">High / low</th>
            <th scope="col">Wind</th>
          </tr>
        </thead>
        <tbody>
          {days.map((day) => (
            <tr key={day.date}>
              <th scope="row">{day.label}</th>
              <td>{formatCm(day.snowfall_cm) ?? '–'}</td>
              <td>
                {formatTemp(day.high_c) ?? '–'} / {formatTemp(day.low_c) ?? '–'}
              </td>
              <td>{formatWind(day.peak_wind_kmh) ?? '–'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  )
}
