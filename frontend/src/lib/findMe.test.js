import { describe, expect, it } from 'vitest'
import { findMe } from './findMe.js'

const answers = (position) => ({ getCurrentPosition: (ok) => ok(position) })
const fails = (code) => ({
  getCurrentPosition: (_ok, no) => no({ code, PERMISSION_DENIED: 1, TIMEOUT: 3 }),
})

describe('findMe', () => {
  it('rounds the point to about 1 km', async () => {
    const me = await findMe(answers({ coords: { latitude: 43.47234, longitude: -80.54491 } }))
    expect(me).toEqual({ origin: { lat: 43.47, lng: -80.54 } })
  })

  it('tells a refusal from any other problem', async () => {
    expect(await findMe(fails(1))).toEqual({ problem: 'denied' })
    expect(await findMe(fails(3))).toEqual({ problem: 'unavailable' })
    expect(await findMe(null)).toEqual({ problem: 'unavailable' })
  })
})
