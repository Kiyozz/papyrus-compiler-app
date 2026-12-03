/*
 * 2022-2026 Kiyozz.
 */

import is from '@sindresorhus/is'
import { net } from 'electron'
import Queue from 'queue'
import { TelemetryEvent } from '#common/telemetry-event.ts'
import type { TelemetryEventProperties } from '#common/telemetry-event.ts'
import { Logger } from '../logger.ts'
import { sanitizeProperties } from './sanitize.ts'
import { parseRetryAfter } from './retry-after.ts'
import { SettingsStore } from '#main/store/settings/store.ts'
import { Env } from '#main/env.ts'
import { inject } from '#main/inject.ts'

/** attempts after the first one when the API answers 429 */
const MAX_RATE_LIMIT_RETRIES = 3

interface Params<E extends TelemetryEvent> {
  name: E
  properties: TelemetryEventProperties[E]
}

@inject()
export class Telemetry {
  readonly #api: string
  readonly #appKey: string
  readonly #logger: Logger
  readonly #telemetryQueue = new Queue({
    concurrency: 3,
    autostart: true,
  })
  #isActive: boolean
  #isOnline = true
  /** timestamp before which nothing is sent, set from a 429 Retry-After */
  #retryAt = 0

  constructor(settingsStore: SettingsStore, env: Env) {
    this.#isActive = settingsStore.get('telemetry.active')
    this.#api = env.telemetryApi
    this.#appKey = env.telemetryApiKey
    this.#logger = new Logger('Telemetry')

    if (
      !env.telemetryEnabled ||
      !is.string(this.#api) ||
      !is.string(this.#appKey) ||
      is.emptyString(this.#api) ||
      is.emptyString(this.#appKey)
    ) {
      this.#logger.debug('no configuration provided. Telemetry is disabled.')
      this.#isActive = false
    }
  }

  event<E extends TelemetryEvent>({
    name,
    properties,
  }: Params<E>): Promise<void> {
    return this.sendRequest(
      { endpoint: '/events', method: 'POST' },
      { type: name, properties, appKey: this.#appKey },
    )
  }

  exception({
    properties,
  }: {
    properties: TelemetryEventProperties[TelemetryEvent.exception]
  }): Promise<void> {
    return this.sendRequest(
      { endpoint: '/events', method: 'POST' },
      { type: TelemetryEvent.exception, properties, appKey: this.#appKey },
    )
  }

  set online(online: boolean) {
    this.#isOnline = online
  }

  set active(active: boolean) {
    this.#isActive = active
  }

  private async sendRequest(
    { endpoint, method }: { endpoint: string; method: 'POST' | 'PUT' },
    payload: Record<string | 'appKey', unknown>,
  ): Promise<void> {
    if (!this.#isActive || !this.#isOnline) {
      if (!this.#isOnline) {
        this.#logger.info('telemetry is disabled: no internet connection')
      }

      if (!this.#isActive) {
        this.#logger.info('telemetry is disabled: not sent')
      }

      return
    }

    payload = {
      ...payload,
      properties: sanitizeProperties(payload.properties),
    }

    const { appKey, ...payloadWithoutAppKey } = payload

    return new Promise((resolve, reject) => {
      this.#telemetryQueue.push(async () => {
        try {
          this.#logger.debug('send telemetry data', payloadWithoutAppKey)
          await this.#fetchWithRateLimit(endpoint, method, payload)

          resolve()
        } catch (error) {
          this.#logger.debug(
            "can't send telemetry data",
            error instanceof Error ? error.message : error,
          )
          this.#logger.info(
            'disabling telemetry for this session because api is either unreachable or an error has occurred',
          )
          this.#isActive = false

          reject(error)
        }
      })
    })
  }

  /**
   * Sends the request, and on 429 waits for Retry-After before trying again.
   * The wait holds back every queued event, not only this one.
   */
  async #fetchWithRateLimit(
    endpoint: string,
    method: 'POST' | 'PUT',
    payload: Record<string, unknown>,
  ): Promise<void> {
    for (let attempt = 1; ; attempt++) {
      await this.#waitForRateLimit()

      if (!this.#isActive || !this.#isOnline) {
        this.#logger.info('telemetry is disabled: not sent')

        return
      }

      const response = await net.fetch(`${this.#api}${endpoint}`, {
        method,
        body: JSON.stringify(payload),
        headers: Telemetry._getHeaders(),
      })

      if (response.status === 429 && attempt <= MAX_RATE_LIMIT_RETRIES) {
        const wait = parseRetryAfter(response.headers.get('Retry-After'))
        this.#retryAt = Math.max(this.#retryAt, Date.now() + wait)
        this.#logger.info(
          `telemetry rate limited: retrying in ${Math.ceil(wait / 1000)}s`,
        )

        continue
      }

      if (!response.ok) {
        this.#logger.debug(
          "can't send telemetry data",
          await Telemetry._getData(response),
        )
      }

      return
    }
  }

  async #waitForRateLimit(): Promise<void> {
    const wait = this.#retryAt - Date.now()

    if (wait > 0) {
      await new Promise((resolve) => setTimeout(resolve, wait))
    }
  }

  private static _getHeaders(): Headers {
    return new Headers([['Content-Type', 'application/json;charset=UTF-8']])
  }

  private static _getData(response: Response): Promise<string | unknown> {
    return response.headers.get('Content-Type')?.includes('json')
      ? response.json()
      : response.text()
  }
}
