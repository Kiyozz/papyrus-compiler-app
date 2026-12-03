/*
 * 2022-2026 Kiyozz.
 */

import type { Script } from './script'

export interface Group {
  name: string
  scripts: Script[]
  /**
   * where the scripts of this group are compiled, the output of the settings
   * is used when it is missing or empty
   */
  output?: string
}
