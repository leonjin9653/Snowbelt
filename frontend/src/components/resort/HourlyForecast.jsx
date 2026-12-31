import { forecastAgeText, forecastDays, formatCm, formatHour, formatTemp, formatWind } from '../../lib/format.js'

// The resort page's forecast: one fold-out per day (<details>, so it opens without
// JavaScript and with the keyboard). The closed row is the day's summary; opening it
// shows each hour. Missing amounts show as a dash, never 0.
export function HourlyForecast({ forecast, fetchedAt }) {
  const days = forecastDays(forecast)
  if (days.length === 0) return <p className="muted">No forecast yet.</p>
  const age = forecastAgeText(fetchedAt)
  return (
    <div className="hourly">
      {age && <p className="muted">{age}</p>}
      {days.map((day) => (
        <details key={day.date} className="hourly__day">
          <summary>
            <span className="hourly__label">{day.label}</span>
            <span className="hourly__summary">
              <span>{formatCm(day.snowfall_cm) ?? '–'} snow</span>
              <span>
                {formatTemp(day.high_c) ?? '–'} / {formatTemp(day.low_c) ?? '–'}
              </span>
              <span>wind {formatWind(day.peak_wind_kmh) ?? '–'}</span>
            </span>
          </summary>
          <table className="hourly__table">
            <caption className="visually-hidden">{day.label}, hour by hour</caption>
            <thead>
              <tr>
                <th scope="col">Hour</th>
                <th scope="col">Temp</th>
                <th scope="col">Snow</th>
                <th scope="col">Wind</th>
              </tr>
            </thead>
            <tbody>
              {day.hours.map((hour) => (
                <tr key={hour.valid_at}>
                  <th scope="row">{formatHour(hour.valid_at)}</th>
                  <td>{formatTemp(hour.temperature_c) ?? '–'}</td>
                  <td>{formatCm(hour.snowfall_cm) ?? '–'}</td>
                  <td>{formatWind(hour.wind_kmh) ?? '–'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      ))}
    </div>
  )
}
