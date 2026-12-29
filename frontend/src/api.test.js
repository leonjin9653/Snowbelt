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

// ---------- Edge cases (Dec 28 review) ----------
import { fetchRoute, NotFoundError } from './api.js'

const fail = (status) => Promise.resolve({ ok: false, status, json: () => Promise.resolve({}) })

describe('prefetchResort failures', () => {
  it('lets "Try again" really ask again after the early request failed', async () => {
    const fetchMock = vi.fn().mockReturnValueOnce(Promise.reject(new TypeError('offline')))
      .mockReturnValueOnce(ok({ slug: 'boler' }))
    vi.stubGlobal('fetch', fetchMock)
    prefetchResort('boler')
    await expect(fetchResort('boler')).rejects.toThrow('offline')
    await Promise.resolve() // let the failure clear the early request
    expect(await fetchResort('boler')).toEqual({ slug: 'boler' })
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('reports a missing resort as NotFoundError, so the panel can say so', async () => {
    vi.stubGlobal('fetch', vi.fn(() => fail(404)))
    await expect(fetchResort('nowhere')).rejects.toBeInstanceOf(NotFoundError)
  })

  it('encodes odd slugs instead of breaking the URL', async () => {
    const fetchMock = vi.fn(() => ok({}))
    vi.stubGlobal('fetch', fetchMock)
    await fetchResort('a/b?c#d')
    expect(fetchMock.mock.calls[0][0]).toMatch(/\/resorts\/a%2Fb%3Fc%23d$/)
  })
})

describe('fetchRoute', () => {
  it('asks once per place and resort, and in the exact form the API expects', async () => {
    const fetchMock = vi.fn(() => ok({ minutes: 23 }))
    vi.stubGlobal('fetch', fetchMock)
    await fetchRoute(43.47, -80.54, 'chicopee')
    await fetchRoute(43.47, -80.54, 'chicopee')
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(fetchMock.mock.calls[0][0]).toMatch(/\/route\?lat=43\.47&lng=-80\.54&resort=chicopee$/)
    await fetchRoute(43.47, -80.54, 'boler')
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('forgets a failure so the route can be tried again', async () => {
    const fetchMock = vi.fn().mockReturnValueOnce(fail(502)).mockReturnValueOnce(ok({ minutes: 95 }))
    vi.stubGlobal('fetch', fetchMock)
    await expect(fetchRoute(43.1, -80.2, 'glen-eden')).rejects.toThrow('502')
    expect(await fetchRoute(43.1, -80.2, 'glen-eden')).toEqual({ minutes: 95 })
  })
})
