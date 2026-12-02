/*
 * 2026 Kiyozz.
 */

import { describe, expect, it } from 'vitest'
import { GameType, toFlag } from '#common/game.ts'
import { generateCompilerCmd } from './generate-compiler-cmd.util'

const exe = 'C:\\Games\\Skyrim\\Papyrus Compiler\\PapyrusCompiler.exe'

describe('generateCompilerCmd', () => {
  it('quotes every path and joins the imports with a semicolon', () => {
    expect(
      generateCompilerCmd({
        exe,
        scriptName: 'MyQuest.psc',
        imports: ['C:\\My Mod\\Scripts', 'C:\\Games\\Skyrim\\Data\\Source'],
        output: 'C:\\Games\\Skyrim\\Data\\Scripts',
        flag: toFlag(GameType.se),
      }),
    ).toBe(
      `"${exe}" "MyQuest.psc" -optimize -i="C:\\My Mod\\Scripts;C:\\Games\\Skyrim\\Data\\Source" -o="C:\\Games\\Skyrim\\Data\\Scripts" -f="TESV_Papyrus_Flags.flg"`,
    )
  })

  it('keeps the order of the imports', () => {
    const cmd = generateCompilerCmd({
      exe,
      scriptName: 'A.psc',
      imports: ['c', 'a', 'b'],
      output: 'out',
      flag: 'TESV_Papyrus_Flags.flg',
    })

    expect(cmd).toContain('-i="c;a;b"')
  })

  it.each([
    [GameType.le, 'TESV_Papyrus_Flags.flg'],
    [GameType.se, 'TESV_Papyrus_Flags.flg'],
    [GameType.vr, 'TESV_Papyrus_Flags.flg'],
    [GameType.fo4, 'Institute_Papyrus_Flags.flg'],
    [GameType.sf, 'Starfield_Papyrus_Flags.flg'],
  ])('passes the %s flag', (game, flag) => {
    const cmd = generateCompilerCmd({
      exe,
      scriptName: 'MyMod:Quest',
      imports: ['src'],
      output: 'out',
      flag: toFlag(game),
    })

    expect(cmd).toBe(
      `"${exe}" "MyMod:Quest" -optimize -i="src" -o="out" -f="${flag}"`,
    )
  })
})
