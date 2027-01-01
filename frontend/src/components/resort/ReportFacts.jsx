import { formatCm, formatCount, reportIsStale } from '../../lib/format.js'
import { Fact } from './Fact.jsx'

const SNOWFALL_24H = 'Snowfall at the hill, 24 h'

// Today's report: runs and lifts, then the snow. "New snow" is always the resort's own
// figure; "Snowfall" is our weather reading for the hill. `snowfall24h` is that reading
// (undefined when the list hasn't loaded, or when the page shows it under Weather).
// `explained`: a note above already says why there's no report, so don't say it twice.
// `compact`: one list with no heading inside (the map's panel, where space is short).
export function ReportFacts({ report, snowfall24h, explained = false, compact = false }) {
  if (!report) {
    return (
      <>
        {!explained && <p className="no-report">No snow report yet. Weather is from Open-Meteo.</p>}
        {snowfall24h !== undefined && (
          <dl className="facts">
            <Fact label={SNOWFALL_24H} value={formatCm(snowfall24h)} />
          </dl>
        )}
      </>
    )
  }
  const old = reportIsStale(report)
  const open = (
    <>
      <Fact label="Runs open" value={formatCount(report.runs_open, report.runs_total)} old={old} />
      <Fact label="Lifts open" value={formatCount(report.lifts_open, report.lifts_total)} old={old} />
    </>
  )
  const snow = (
    <>
      <Fact label="Base depth" value={formatCm(report.base_depth_cm)} old={old} />
      <Fact label="Reported new snow, 24 h" value={formatCm(report.new_snow_24h_cm)} old={old} />
      {snowfall24h !== undefined && <Fact label={SNOWFALL_24H} value={formatCm(snowfall24h)} />}
    </>
  )
  if (compact) {
    return (
      <dl className="facts">
        {open}
        {snow}
      </dl>
    )
  }
  return (
    <>
      <dl className="facts">{open}</dl>
      <h3>Snow</h3>
      <dl className="facts">{snow}</dl>
    </>
  )
}
