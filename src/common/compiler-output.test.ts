/*
 * 2026 Kiyozz.
 */

import { describe, expect, it } from 'vitest'
import { parseCompilerMessage } from './compiler-output'

describe('parseCompilerMessage', () => {
  it('reads a Windows path, its line and column', () => {
    expect(
      parseCompilerMessage(
        'C:\\Games\\Skyrim\\Data\\Source\\Scripts\\MyQuest.psc(42,8): variable foo is undefined',
      ),
    ).toEqual({
      location: 'C:\\Games\\Skyrim\\Data\\Source\\Scripts\\MyQuest.psc(42,8)',
      file: 'C:\\Games\\Skyrim\\Data\\Source\\Scripts\\MyQuest.psc',
      line: 42,
      column: 8,
      message: 'variable foo is undefined',
    })
  })

  it('keeps spaces and parentheses of the path', () => {
    expect(
      parseCompilerMessage(
        'D:\\Mod Organizer (SE)\\mods\\My Mod\\Scripts\\Source\\A.psc(1,0): mismatched input',
      ),
    ).toMatchObject({
      file: 'D:\\Mod Organizer (SE)\\mods\\My Mod\\Scripts\\Source\\A.psc',
      line: 1,
      column: 1,
      message: 'mismatched input',
    })
  })

  it('reads a namespaced script and an uppercase extension', () => {
    expect(
      parseCompilerMessage(
        '/mods/Source/User/MyMod/Quest.PSC(3,12): no viable alternative',
      ),
    ).toMatchObject({
      file: '/mods/Source/User/MyMod/Quest.PSC',
      line: 3,
      column: 12,
    })
  })

  it.each([
    'Starting 1 compile threads for 1 files...',
    'Compiling "MyQuest"...',
    'No output generated for MyQuest, compilation failed.',
    'Batch compile of 1 files finished. 0 succeeded, 1 failed.',
    'Failed on MyQuest.psc',
    'MyQuest.psc(0,1): line 0 does not exist',
    '',
  ])('ignores %j', (line) => {
    expect(parseCompilerMessage(line)).toBeNull()
  })
})
