/**
 * Formats a stored wear day (`YYYY-MM-DD`), e.g. "24 October 2026".
 *
 * Read in UTC because that is how the day is stored: midnight UTC on the
 * chosen date. Formatting it in local time would show the previous day for
 * anyone west of Greenwich.
 */
export function formatWearDay(day: string): string {
  return new Date(`${day}T00:00:00Z`).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })
}

/**
 * Today, or another moment, as the user's own calendar day (`YYYY-MM-DD`).
 *
 * Built from local parts, not toISOString(), which shifts to UTC and can land
 * on the previous or next day. "Wore it today" has to mean the user's today.
 */
export function localDay(date: Date = new Date()): string {
  const month = `${date.getMonth() + 1}`.padStart(2, '0')
  const day = `${date.getDate()}`.padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}
