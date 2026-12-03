/*
 * 2026 Kiyozz.
 */

import { describe, expect, it } from 'vitest'
import {
  DEFAULT_RETRY_AFTER_MS,
  MAX_RETRY_AFTER_MS,
  parseRetryAfter,
} from './retry-after'

const now = Date.parse('2026-12-03T10:00:00Z')

describe('parseRetryAfter', () => {
  it('reads delay-seconds', () => {
    expect(parseRetryAfter('42', now)).toBe(42_000)
    expect(parseRetryAfter(' 0 ', now)).toBe(0)
  })

  it('reads an HTTP date', () => {
    expect(parseRetryAfter('Thu, 03 Dec 2026 10:00:30 GMT', now)).toBe(30_000)
  })

  it('does not wait for a date in the past', () => {
    expect(parseRetryAfter('Thu, 03 Dec 2026 09:59:00 GMT', now)).toBe(0)
  })

  it.each([null, '', 'soon', '-5', '1.5'])(
    'falls back to the default for %o',
    (value) => {
      expect(parseRetryAfter(value, now)).toBe(DEFAULT_RETRY_AFTER_MS)
    },
  )

  it('caps the wait', () => {
    expect(parseRetryAfter('86400', now)).toBe(MAX_RETRY_AFTER_MS)
  })
})
