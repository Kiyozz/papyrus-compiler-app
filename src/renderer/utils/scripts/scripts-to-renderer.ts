/*
 * 2022-2026 Kiyozz.
 */

import { ScriptStatus } from '../../enums/script-status.enum'
import { uuid } from '../uuid'
import type { Script } from '../../../common/types/script'
import type { ScriptRenderer } from '../../types'

export const scriptsToRenderer = (
  scriptsRenderer: ScriptRenderer[],
  scripts: Script[],
  /** output folder of the group the scripts come from */
  output?: string,
): ScriptRenderer[] => {
  return [
    ...scriptsRenderer,
    ...scripts.map((s) => {
      const script: ScriptRenderer = {
        ...s,
        id: uuid(),
        status: ScriptStatus.idle,
        ...(output?.trim() ? { output: output.trim() } : {}),
      }

      return script
    }),
  ]
}
