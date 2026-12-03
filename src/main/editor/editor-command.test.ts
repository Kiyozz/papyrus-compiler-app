/*
 * 2026 Kiyozz.
 */

import { describe, expect, it } from 'vitest'
import {
  splitCommandLine,
  toCustomCommand,
  toVscodeUrl,
} from './editor-command'

const location = {
  file: 'C:\\Mod Organizer\\mods\\My Mod\\Scripts\\Source\\MyQuest.psc',
  line: 42,
  column: 8,
}

describe('toVscodeUrl', () => {
  it('opens a Windows path at its line and column', () => {
    expect(toVscodeUrl(location)).toBe(
      'vscode://file/C:/Mod%20Organizer/mods/My%20Mod/Scripts/Source/MyQuest.psc:42:8',
    )
  })

  it('opens an absolute posix path', () => {
    expect(
      toVscodeUrl({ file: '/home/me/#mods/A.psc', line: 1, column: 1 }),
    ).toBe('vscode://file/home/me/%23mods/A.psc:1:1')
  })
})

describe('splitCommandLine', () => {
  it('keeps quoted parts whole and backslashes as they are', () => {
    expect(
      splitCommandLine(
        '"C:\\Program Files\\Notepad++\\notepad++.exe"  -n{line} -c{column} "{file}"',
      ),
    ).toEqual([
      'C:\\Program Files\\Notepad++\\notepad++.exe',
      '-n{line}',
      '-c{column}',
      '{file}',
    ])
  })

  it('keeps an empty quoted part', () => {
    expect(splitCommandLine('a "" b')).toEqual(['a', '', 'b'])
  })

  it('returns nothing for a blank command', () => {
    expect(splitCommandLine('   ')).toEqual([])
  })
})

describe('toCustomCommand', () => {
  it('fills the placeholders after the split', () => {
    expect(toCustomCommand('subl {file}:{line}:{column}', location)).toEqual({
      program: 'subl',
      args: [`${location.file}:42:8`],
    })
  })

  it('fills the Notepad++ command', () => {
    expect(
      toCustomCommand(
        '"C:\\Program Files\\Notepad++\\notepad++.exe" -n{line} -c{column} "{file}"',
        location,
      ),
    ).toEqual({
      program: 'C:\\Program Files\\Notepad++\\notepad++.exe',
      args: ['-n42', '-c8', location.file],
    })
  })

  it('adds the file last when the command does not place it', () => {
    expect(toCustomCommand('notepad.exe', location)).toEqual({
      program: 'notepad.exe',
      args: [location.file],
    })
  })

  it('returns null for an empty command', () => {
    expect(toCustomCommand('', location)).toBeNull()
  })
})
