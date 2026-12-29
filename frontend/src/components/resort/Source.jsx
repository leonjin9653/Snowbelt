import { formatReportDate, formatReportTime, reportIsStale } from '../../lib/format.js'

// Where the numbers come from and when they were read
export function Source({ resort }) {
  const report = resort.latest_report
  const reportLink = resort.report_url ?? resort.website_url
  const stale = report && reportIsStale(report)
  return (
    <footer className="panel-source">
      {/* With no report, the facts above already say so; only the weather credit stays */}
      {report && (
        <p className={stale ? 'is-stale' : undefined}>
          Snow report from{' '}
          {reportLink ? <a href={reportLink}>{resort.name}'s website</a> : `${resort.name}'s website`}
          {report.reported_at && `, dated ${formatReportDate(report.reported_at)}`}, checked{' '}
          {formatReportTime(report.scraped_at)}.
          {stale && ' It may be out of date.'}
        </p>
      )}
      {resort.weather && (
        <p>
          Weather from <a href="https://open-meteo.com/">Open-Meteo</a>, for{' '}
          {formatReportTime(resort.weather.valid_at)}.
        </p>
      )}
    </footer>
  )
}
