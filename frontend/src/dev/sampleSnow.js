// Dev only: ?sample-snow=8 pretends every resort had 8 cm of snow in the last 24 h,
// with snow falling now, so snowy designs can be seen when the real weather is dry.
// api.js calls this only when import.meta.env.DEV is true, so production never has it.
export function withSampleSnow(resorts) {
  const value = new URLSearchParams(window.location.search).get('sample-snow')
  const cm = Number(value)
  if (!value || !Number.isFinite(cm)) return resorts
  return resorts.map((r) => ({
    ...r,
    snowfall_24h_cm: cm,
    weather: r.weather && { ...r.weather, snowfall_cm: Math.round((cm / 8) * 10) / 10 },
  }))
}
