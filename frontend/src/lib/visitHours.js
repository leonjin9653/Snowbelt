// Which of a hill's posted hours apply on a date. Date keys are 'YYYY-MM-DD', so comparing
// them as text puts them in order.

// The first period covering `today` wins, so a single day like a holiday is listed before
// the weeks around it. A period without dates is a usual week and always applies. `today`
// is null in the built page, where dated hours can't be known to apply yet.
export function periodOn(periods, today) {
  return (periods ?? []).find((p) => !p.from || (today && p.from <= today && today <= p.until)) ?? null
}

const parts = (key) => {
  const date = new Date(`${key}T00:00:00Z`)
  return [date.toLocaleDateString('en-US', { timeZone: 'UTC', month: 'long' }), date.getUTCDate()]
}

// "January 1", "January 5 to 30" or "January 6 to March 13"; null for a usual week
export function periodText({ from, until }) {
  if (!from) return null
  const [month, day] = parts(from)
  const [lastMonth, lastDay] = parts(until)
  if (from === until) return `${month} ${day}`
  return `${month} ${day} to ${month === lastMonth ? '' : `${lastMonth} `}${lastDay}`
}
