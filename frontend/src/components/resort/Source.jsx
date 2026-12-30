import { formatReportDate, formatReportTime, reportIsStale } from '../../lib/format.js'

// Where the numbers come from and when they were read. `show` picks 'report',
// 'weather' or both (the resort page credits each in its own section).
// `stale` forces the out-of-date wording (a paused hill's old report).
export function Source({ resort, show = 'both', stale: forcedStale }) {
  const report = resort.latest_report
  const reportLink = resort.report_url ?? resort.website_url
  const stale = forcedStale || (report && reportIsStale(report))
  const showReport = show !== 'weather' && report
  const showWeather = show !== 'report' && resort.weather
  if (!showReport && !showWeather) return null
  return (
    <footer className="panel-source">
      {/* With no report, the facts above already say so; only the weather credit stays */}
      {showReport && (
        <p className={stale ? 'is-stale' : undefined}>
          Snow report from{' '}
          {reportLink ? <a href={reportLink}>{resort.name}'s website</a> : `${resort.name}'s website`}
          {report.reported_at && `, dated ${formatReportDate(report.reported_at)}`}, checked{' '}
          {formatReportTime(report.scraped_at)}.
          {stale && ' It may be out of date.'}
        </p>
      )}
      {showWeather && (
        <p>
          Weather from <a href="https://open-meteo.com/">Open-Meteo</a>, for{' '}
          {formatReportTime(resort.weather.valid_at)}.
        </p>
      )}
    </footer>
  )
}
