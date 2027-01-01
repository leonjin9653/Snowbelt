import { useState } from 'react'
import { formatCm, STATUS_LABELS } from '../../lib/format.js'
import { describeDay, lineParts, niceMax, openBase, shortDate } from '../../lib/history.js'

// Three strips on one timeline: open days, base depth, snowfall. Separate strips, not two
// scales on one chart, which would suggest a link between the lines that isn't there.
// Positions are percentages, so it fits any width without measuring the page.
export function SeasonChart({ days }) {
  const [picked, setPicked] = useState(null)
  const last = days.length - 1
  // Until a day is picked, the latest one with a report: this morning's may not be in yet
  const latest = days.reduce((found, d, i) => (d.status != null ? i : found), 0)
  const index = Math.min(picked ?? latest, last)
  const slots = Math.max(days.length, 10) // early in the season, don't stretch a few days
  const at = (i) => ((i + 0.5) / slots) * 100

  const bases = days.map(openBase)
  const snow = days.map((d) => d.snowfall_cm)
  const hasBase = bases.some((v) => v != null)
  const hasSnow = snow.some((v) => v >= 0.05)
  const baseMax = niceMax(bases, 20)
  const snowMax = niceMax(snow, 4)

  const pick = (event) => {
    const box = event.currentTarget.getBoundingClientRect()
    const i = Math.floor(((event.clientX - box.left) / box.width) * slots)
    setPicked(Math.max(0, Math.min(last, i)))
  }
  const onKeyDown = (event) => {
    const next = { ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: last }[event.key]
    if (next === undefined) return
    event.preventDefault()
    setPicked(Math.max(0, Math.min(last, next)))
  }

  // At most 4 dates along the bottom, so they fit on a phone
  const every = Math.ceil(slots / 4)
  const ticks = days.map((_, i) => i).filter((i) => i % every === 0)

  return (
    <div className="season">
      <p className="season__readout">{describeDay(days[index])}</p>
      <div
        className="season__plot"
        role="slider"
        tabIndex={0}
        aria-label="Day of the season"
        aria-valuemin={0}
        aria-valuemax={last}
        aria-valuenow={index}
        aria-valuetext={describeDay(days[index])}
        onPointerMove={pick}
        onPointerDown={pick}
        onPointerLeave={(event) => event.pointerType === 'mouse' && setPicked(null)}
        onKeyDown={onKeyDown}
      >
        {picked != null && <span className="season__cursor" style={{ left: `${at(index)}%` }} />}

        <h3>Open days</h3>
        <div className={`season__days${slots > 45 ? ' season__days--dense' : ''}`}>
          {days.map((day, i) => (
            <span
              key={day.date}
              className={`season__day season__day--${day.status ?? 'none'}`}
              style={{ left: `${(i / slots) * 100}%`, width: `calc(${100 / slots}% + ${slots > 45 ? 0.6 : 0}px)` }}
            />
          ))}
        </div>

        {hasBase && (
          <>
            <h3>Base depth on open days</h3>
            <Strip max={baseMax}>
              <svg viewBox={`0 0 ${slots} ${baseMax}`} preserveAspectRatio="none">
                {lineParts(bases).map((part) => (
                  <polyline key={part[0][0]} points={part.map(([i, v]) => `${i + 0.5},${baseMax - v}`).join(' ')} />
                ))}
              </svg>
              {/* Dots while there's room for them; a lone day would be invisible without one */}
              {bases.map((v, i) => {
                const alone = v != null && bases[i - 1] == null && bases[i + 1] == null
                if (v == null || !(days.length <= 31 || alone || i === index)) return null
                return (
                  <i key={days[i].date} className="season__dot" style={{ left: `${at(i)}%`, bottom: `${(v / baseMax) * 100}%` }} />
                )
              })}
            </Strip>
          </>
        )}

        <h3>Snowfall each day</h3>
        {hasSnow ? (
          <Strip max={snowMax} low>
            {snow.map((v, i) =>
              v >= 0.05 ? (
                <i
                  key={days[i].date}
                  className={`season__bar${days[i].partial ? ' season__bar--partial' : ''}`}
                  style={{ left: `${at(i)}%`, width: `min(24px, ${70 / slots}%)`, height: `${(v / snowMax) * 100}%` }}
                />
              ) : null,
            )}
          </Strip>
        ) : (
          <p className="season__none">None measured since {shortDate(days[0].date)}.</p>
        )}

        <div className="season__dates" aria-hidden="true">
          {ticks.map((i) => (
            <span key={days[i].date} style={{ left: `${at(i)}%` }}>
              {shortDate(days[i].date)}
            </span>
          ))}
        </div>
      </div>

      <ul className="season__key" aria-label="Key">
        <li>
          <span className="season__day season__day--open" /> Open
        </li>
        <li>
          <span className="season__day season__day--closed" /> Closed
        </li>
        <li>
          <span className="season__day season__day--none" /> No clear report
        </li>
        {hasSnow && days.some((d) => d.partial && d.snowfall_cm >= 0.05) && (
          <li>
            <span className="season__bar season__bar--partial" /> Part of the day’s snowfall
          </li>
        )}
      </ul>

      <details className="season__details">
        <summary>See every day as a table</summary>
        {/* tabIndex lets the keyboard scroll it */}
        <div className="season__scroll" role="region" aria-label="Every day of the season" tabIndex={0}>
          <table className="hourly__table">
            <caption className="visually-hidden">Each day of the season, newest first</caption>
            <thead>
              <tr>
                <th scope="col">Day</th>
                <th scope="col">Status</th>
                <th scope="col">Runs</th>
                <th scope="col">Base</th>
                <th scope="col">Snowfall</th>
              </tr>
            </thead>
            <tbody>
              {[...days].reverse().map((day) => (
                <tr key={day.date}>
                  <th scope="row">{shortDate(day.date)}</th>
                  <td>{day.status === 'unknown' ? 'Not reported' : (STATUS_LABELS[day.status] ?? '–')}</td>
                  <td>{day.runs_open ?? '–'}</td>
                  <td>{formatCm(openBase(day)) ?? '–'}</td>
                  <td>
                    {formatCm(day.snowfall_cm) ?? '–'}
                    {day.partial && day.snowfall_cm != null && ' (part)'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </div>
  )
}

// One strip's frame: lines at 0, half and full height, labelled at the right
function Strip({ max, low = false, children }) {
  return (
    <div className={low ? 'season__strip season__strip--low' : 'season__strip'}>
      {[0, max / 2, max].map((v) => (
        <span key={v} className="season__line" style={{ bottom: `${(v / max) * 100}%` }}>
          <b>{v === max ? `${v} cm` : v}</b>
        </span>
      ))}
      {children}
    </div>
  )
}
