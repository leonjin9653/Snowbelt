import { afterEach, describe, expect, it, vi } from 'vitest'
import { fetchResort, prefetchResort } from './api.js'

const ok = (body) => Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(body) })

afterEach(() => {
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe('prefetchResort', () => {
  it('lets the panel reuse the request started on click', async () => {
    const fetchMock = vi.fn(() => ok({ slug: 'horseshoe' }))
    vi.stubGlobal('fetch', fetchMock)
    prefetchResort('horseshoe')
    expect(await fetchResort('horseshoe')).toEqual({ slug: 'horseshoe' })
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it('fetches again once the early request is over 10 seconds old', async () => {
    vi.useFakeTimers()
    const fetchMock = vi.fn(() => ok({ slug: 'chicopee' }))
    vi.stubGlobal('fetch', fetchMock)
    prefetchResort('chicopee')
    vi.advanceTimersByTime(11_000)
    await fetchResort('chicopee')
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })
})
