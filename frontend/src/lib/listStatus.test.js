import { describe, expect, it } from 'vitest'
import { listStatus } from './listStatus.js'

const fresh = () => ({ status: 'open', scraped_at: new Date().toISOString(), reported_at: null })

describe('listStatus', () => {
  it('points to the resort’s site for the hills snowbelt doesn’t read', () => {
    for (const slug of ['horseshoe', 'blue-mountain', 'batawa', 'sir-sams']) {
      expect(listStatus({ slug, latest_report: null })).toBe('held')
    }
  })

  it('is the report’s status for the rest, and for a hill it has no facts on', () => {
    expect(listStatus({ slug: 'moonstone', latest_report: fresh() })).toBe('open')
    expect(listStatus({ slug: 'new-hill', latest_report: null })).toBe('none')
  })
})
