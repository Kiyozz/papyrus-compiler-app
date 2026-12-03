/*
 * 2022-2026 Kiyozz.
 */

import is from '@sindresorhus/is'
import type { Group as GroupConfig } from '../../common/types/group'
import type { Script } from '../../common/types/script'
import type { ScriptRenderer } from './script-renderer'

export interface GroupRenderer {
  name: string
  scripts: ScriptRenderer[]
  output?: string
}

export const isAllGroupsEmpty = (groups: Group[]): boolean => {
  return groups.every((g) => g.isEmpty)
}

export class Group {
  constructor(
    public name: string,
    public scripts: Script[],
    /** empty when the group compiles to the output folder of the settings */
    public output = '',
  ) {}

  get hasOutput(): boolean {
    return is.nonEmptyStringAndNotWhitespace(this.output)
  }

  /** shape saved in the settings, `output` is left out when the group has none */
  toConfig(): GroupConfig {
    return {
      name: this.name,
      scripts: this.scripts.map((s) => ({ name: s.name, path: s.path })),
      ...(this.hasOutput ? { output: this.output.trim() } : {}),
    }
  }

  get isEmpty(): boolean {
    return is.emptyArray(this.scripts)
  }
}
