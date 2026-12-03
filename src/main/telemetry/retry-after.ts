/*
 * 2026 Kiyozz.
 */

/** wait used when a 429 comes without a usable Retry-After */
export const DEFAULT_RETRY_AFTER_MS = 60_000

/** the telemetry API limits per hour, a longer wait means a bad header */
export const MAX_RETRY_AFTER_MS = 60 * 60_000

/**
 * Milliseconds to wait from a Retry-After header, either delay-seconds or an
 * HTTP date. Falls back to DEFAULT_RETRY_AFTER_MS and caps at
 * MAX_RETRY_AFTER_MS.
 */
export function parseRetryAfter(
  value: string | null,
  now: number = Date.now(),
): number {
  const header = value?.trim()

  if (!header) {
    return DEFAULT_RETRY_AFTER_MS
  }

  let ms = Number.NaN

  if (/^\d+$/.test(header)) {
    ms = Number(header) * 1000
  } else if (/^[a-z]{3},? /i.test(header)) {
    // every HTTP date format starts with the day name
    ms = Date.parse(header) - now
  }

  if (Number.isNaN(ms)) {
    return DEFAULT_RETRY_AFTER_MS
  }

  return Math.min(Math.max(ms, 0), MAX_RETRY_AFTER_MS)
}
