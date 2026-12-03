/*
 * 2026 Kiyozz.
 */

import type { SourceLocation } from './editor'

// `C:\Mods\Source\Scripts\MyQuest.psc(42,8): variable foo is undefined`, the
// same for every game. The path can hold spaces and parentheses.
const MESSAGE =
  /^\s*(?<location>(?<file>.+?\.psc)\((?<line>\d+),(?<column>\d+)\)):\s*(?<message>.*)$/i

export interface CompilerMessage extends SourceLocation {
  /** what the compiler printed before the message: the file and its position */
  location: string
  message: string
}

/** the file, line and column of a line of the compiler output, if it has some */
export function parseCompilerMessage(line: string): CompilerMessage | null {
  const groups = MESSAGE.exec(line)?.groups

  if (groups === undefined) {
    return null
  }

  const lineNumber = Number(groups.line)
  const column = Number(groups.column)

  if (lineNumber < 1) {
    return null
  }

  return {
    location: groups.location as string,
    file: (groups.file as string).trim(),
    line: lineNumber,
    // the compiler counts columns from 0 on some messages, editors from 1
    column: Math.max(column, 1),
    message: groups.message as string,
  }
}
