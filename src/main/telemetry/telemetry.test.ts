/*
 * 2026 Kiyozz.
 */

import { net } from 'electron'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { TelemetryEvent } from '#common/telemetry-event.ts'
import type { Env } from '../env'
import type { SettingsStore } from '../store/settings/store'
import { Telemetry } from './telemetry'

vi.mock('electron', () => ({ net: { fetch: vi.fn() } }))
// the real store opens electron-store, only its `get` is used here
vi.mock('../store/settings/store', () => ({ SettingsStore: class {} }))

const fetch = vi.mocked(net.fetch)

function createTelemetry(): Telemetry {
  const store = { get: () => true } as unknown as SettingsStore
  const env = {
    telemetryEnabled: true,
    telemetryApi: 'https://telemetry.test/api/v1',
    telemetryApiKey: 'key',
  } as Env

  return new Telemetry(store, env)
}

function send(telemetry: Telemetry): Promise<void> {
  return telemetry.exception({ properties: { error: 'boom', stack: '' } })
}

const ok = () => new Response(null, { status: 201 })
const limited = (retryAfter: string) =>
  new Response(null, { status: 429, headers: { 'Retry-After': retryAfter } })

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  vi.useRealTimers()
})

describe('Telemetry rate limit', () => {
  it('waits for Retry-After before sending the event again', async () => {
    fetch.mockResolvedValueOnce(limited('10')).mockResolvedValueOnce(ok())
    const telemetry = createTelemetry()

    const sent = send(telemetry)
    await vi.advanceTimersByTimeAsync(9_999)
    expect(fetch).toHaveBeenCalledTimes(1)

    await vi.advanceTimersByTimeAsync(1)
    await sent
    expect(fetch).toHaveBeenCalledTimes(2)
    expect(fetch.mock.calls[1]?.[1]?.body).toBe(fetch.mock.calls[0]?.[1]?.body)
  })

  it('holds back the other queued events during the wait', async () => {
    fetch.mockResolvedValueOnce(limited('5')).mockResolvedValue(ok())
    const telemetry = createTelemetry()

    const first = send(telemetry)
    await vi.advanceTimersByTimeAsync(0)
    const second = send(telemetry)
    await vi.advanceTimersByTimeAsync(4_999)
    expect(fetch).toHaveBeenCalledTimes(1)

    await vi.advanceTimersByTimeAsync(1)
    await Promise.all([first, second])
    expect(fetch).toHaveBeenCalledTimes(3)
  })

  it('drops the event after the last retry', async () => {
    fetch.mockResolvedValue(limited('1'))
    const telemetry = createTelemetry()

    const sent = send(telemetry)
    await vi.advanceTimersByTimeAsync(10_000)
    await sent
    expect(fetch).toHaveBeenCalledTimes(4)
  })

  it('drops the event when telemetry is turned off during the wait', async () => {
    fetch.mockResolvedValueOnce(limited('10')).mockResolvedValue(ok())
    const telemetry = createTelemetry()

    const sent = send(telemetry)
    await vi.advanceTimersByTimeAsync(0)
    telemetry.active = false
    await vi.advanceTimersByTimeAsync(10_000)
    await sent
    expect(fetch).toHaveBeenCalledTimes(1)
  })
})

describe('Telemetry events', () => {
  it('sends the event with its app key', async () => {
    fetch.mockResolvedValue(ok())

    await send(createTelemetry())

    expect(fetch).toHaveBeenCalledWith(
      'https://telemetry.test/api/v1/events',
      expect.objectContaining({ method: 'POST' }),
    )
    expect(JSON.parse(String(fetch.mock.calls[0]?.[1]?.body))).toMatchObject({
      type: TelemetryEvent.exception,
      appKey: 'key',
    })
  })
})
