/*
 * 2026 Kiyozz.
 */

import type { SourceLocation } from '#common/editor.ts'
import { toSlash } from '../slash'

/**
 * `vscode://file/C:/My%20Mod/Quest.psc:42:8`: VS Code opens the file at that
 * position, in the window already open if it has one.
 */
export function toVscodeUrl({ file, line, column }: SourceLocation): string {
  const segments = toSlash(file)
    .split('/')
    .filter((s, i) => i === 0 || s !== '')
    // a drive letter stays as is, VS Code reads `C%3A` as a folder name
    .map((s) => (/^[a-z]:$/i.test(s) ? s : encodeURIComponent(s)))
  const encoded = segments.join('/').replace(/^\//, '')

  return `vscode://file/${encoded}:${line}:${column}`
}

/**
 * Splits a command line on spaces, a part between double quotes is kept whole.
 * Backslashes are not escapes: they separate the folders of Windows paths.
 */
export function splitCommandLine(command: string): string[] {
  const parts: string[] = []
  let current = ''
  let quoted = false
  let started = false

  for (const char of command) {
    if (char === '"') {
      quoted = !quoted
      started = true
    } else if (!quoted && /\s/.test(char)) {
      if (started) {
        parts.push(current)
        current = ''
        started = false
      }
    } else {
      current += char
      started = true
    }
  }

  if (started) {
    parts.push(current)
  }

  return parts
}

/**
 * The program and arguments of a custom editor command, its `{file}`, `{line}`
 * and `{column}` replaced. Each part is filled after the split: a path with
 * spaces stays one argument, quoted or not. The file goes last when the
 * command does not say where.
 */
export function toCustomCommand(
  template: string,
  { file, line, column }: SourceLocation,
): { program: string; args: string[] } | null {
  const parts = splitCommandLine(template)

  if (parts.length === 0) {
    return null
  }

  const fill = (part: string) =>
    part
      .replaceAll('{file}', file)
      .replaceAll('{line}', String(line))
      .replaceAll('{column}', String(column))

  const [program, ...args] = parts as [string, ...string[]]

  if (!template.includes('{file}')) {
    args.push('{file}')
  }

  return { program: fill(program), args: args.map(fill) }
}
