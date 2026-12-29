// Why a hill's snow report is missing or old (Blue Mountain D10, Horseshoe D27),
// with a link to the resort's own report
export function ReportNote({ note, reportUrl }) {
  if (!note) return null
  const [before, after] = note.split('their site')
  return (
    <p className="report-note">
      {after === undefined ? (
        note
      ) : (
        <>
          {before}
          <a href={reportUrl}>their site</a>
          {after}
        </>
      )}
    </p>
  )
}
