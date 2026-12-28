// Dev only, so snowy designs can be seen when the real weather is dry. api.js calls
// this only when import.meta.env.DEV is true, so production never has it.
//   ?sample-snow=8                      every resort had 8 cm in 24 h and it's snowing now
//   ?sample-snowing=moonstone:2,boler   only these are snowing now (cm this hour, default 1)
export function withSampleSnow(resorts) {
  const params = new URLSearchParams(window.location.search)
  const now = new Date().toISOString()
  let result = resorts

  const allCm = Number(params.get('sample-snow'))
  if (params.get('sample-snow') && Number.isFinite(allCm)) {
    result = result.map((r) => ({
      ...r,
      snowfall_24h_cm: allCm,
      weather: r.weather && {
        ...r.weather,
        valid_at: now,
        snowfall_cm: Math.round((allCm / 8) * 10) / 10,
      },
    }))
  }

  const snowing = new Map(
    (params.get('sample-snowing') ?? '')
      .split(',')
      .filter(Boolean)
      .map((item) => {
        const [slug, cm] = item.split(':')
        return [slug, Number(cm ?? 1) || 1]
      }),
  )
  if (snowing.size) {
    result = result.map((r) =>
      snowing.has(r.slug) && r.weather
        ? { ...r, weather: { ...r.weather, valid_at: now, snowfall_cm: snowing.get(r.slug) } }
        : r,
    )
  }
  return result
}
