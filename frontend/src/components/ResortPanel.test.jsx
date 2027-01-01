import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { ErrorNote } from './resort/ErrorNote.jsx'
import { ReportFacts } from './resort/ReportFacts.jsx'

const HOUR = 3600e3
const report = (hoursAgo) => ({
  status: 'open', runs_open: 22, runs_total: 37, lifts_open: 9, lifts_total: 12, base_depth_cm: 30,
  new_snow_24h_cm: null, scraped_at: new Date(Date.now() - hoursAgo * HOUR).toISOString(), reported_at: null,
})

describe('ReportFacts', () => {
  it('mutes an out-of-date report’s numbers, but not our own snowfall', () => {
    const html = renderToStaticMarkup(<ReportFacts report={report(40)} snowfall24h={2} compact />)
    expect(html.match(/is-old/g)).toHaveLength(3) // runs, lifts, base
    expect(html).toContain('<dd>2 cm</dd>')
    expect(renderToStaticMarkup(<ReportFacts report={report(1)} />)).not.toContain('is-old')
  })

  it('puts runs, lifts and base first, in one list, in the panel', () => {
    const labels = [...renderToStaticMarkup(<ReportFacts report={report(1)} compact />).matchAll(/<dt>(.*?)<\/dt>/g)]
    expect(labels.slice(0, 3).map((m) => m[1])).toEqual(['Runs open', 'Lifts open', 'Base depth'])
  })
})

describe('ErrorNote', () => {
  it('stays up and says it’s trying', () => {
    const html = renderToStaticMarkup(<ErrorNote trying />)
    expect(html).toContain('aren’t loading')
    expect(html).toContain('<button type="button" aria-disabled="true">Trying…</button>')
  })
})
