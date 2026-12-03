/*
 * 2022-2026 Kiyozz.
 */

import type { Group } from './group'
import type {
  CompilerPath,
  Flag,
  GameType,
  GamePath,
  OutputPath,
} from '../game'
import type { LogLevel } from '../log-level'
import type { Theme } from '../theme'
import type { EditorType } from '../editor'

interface Game {
  type: GameType
  path: GamePath
}

interface Compilation {
  concurrentScripts: number
  compilerPath: CompilerPath
  flag: Flag
  output: OutputPath
  /** strip the identifying information the compiler writes in the pex header */
  anonymize: boolean
}

interface ConfigMo2 {
  use: boolean
}

interface Telemetry {
  active: boolean
  /** the user answered the consent dialog: nothing is sent before that */
  asked: boolean
}

interface ConfigEditor {
  /** what opens a script from a message of the compilation logs */
  type: EditorType
  /** the command line of the custom editor, with {file}, {line} and {column} */
  command: string
}

interface Setup {
  /** the setup wizard was walked through to its end at least once */
  done: boolean
}

export interface Config {
  game: Game
  compilation: Compilation
  mo2: ConfigMo2
  groups: Group[]
  telemetry: Telemetry
  setup: Setup
  editor: ConfigEditor
  theme: Theme
  locale: string
  logLevel: LogLevel
  __internal__: unknown
}
