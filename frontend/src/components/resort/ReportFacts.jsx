import { formatCm, formatCount } from '../../lib/format.js'
import { Fact } from './Fact.jsx'

// Today's report: runs and lifts, then the snow. `snowfall24h` is our own weather
// reading for the hill (undefined when the list hasn't loaded, so the row is left out).
export function ReportFacts({ report, snowfall24h }) {
  if (!report) {
    return (
      <>
        <p className="no-report">No snow report yet. Weather is from Open-Meteo.</p>
        {snowfall24h !== undefined && (
          <dl className="facts">
            <Fact label="Snowfall here, 24 h" value={formatCm(snowfall24h)} />
          </dl>
        )}
      </>
    )
  }
  return (
    <>
      <dl className="facts">
        <Fact label="Runs open" value={formatCount(report.runs_open, report.runs_total)} />
        <Fact label="Lifts open" value={formatCount(report.lifts_open, report.lifts_total)} />
      </dl>
      <h3>Snow</h3>
      <dl className="facts">
        <Fact label="Base depth" value={formatCm(report.base_depth_cm)} />
        <Fact label="New snow, 24 h" value={formatCm(report.new_snow_24h_cm)} />
        <Fact label="New snow, 7 days" value={formatCm(report.new_snow_7d_cm)} />
        {snowfall24h !== undefined && <Fact label="Snowfall here, 24 h" value={formatCm(snowfall24h)} />}
      </dl>
    </>
  )
}
