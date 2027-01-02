import { renderToString } from 'react-dom/server'
import { expect, it } from 'vitest'
import { ResortList } from './ResortList.jsx'

it('explains the three dots above the list, with the dots the rows use', () => {
  const resort = { slug: 'moonstone', name: 'Mount St. Louis Moonstone', latest_report: null, weather: null, snowfall_24h_cm: null }
  const html = renderToString(<ResortList resorts={[resort]} onSelect={() => {}} />)
  const legend = html.slice(html.indexOf('class="legend"'), html.indexOf('resort-list__snow-label'))
  expect(legend.replace(/<[^>]+>/g, '')).toMatch(/Open.*Closed.*Check their site/)
  for (const status of ['open', 'closed', 'none']) expect(legend).toContain(`status-dot--${status}`)
})
