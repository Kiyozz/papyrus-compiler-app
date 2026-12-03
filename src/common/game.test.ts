/*
 * 2026 Kiyozz.
 */

import { describe, expect, it } from 'vitest'
import {
  GameSource,
  GameType,
  isCompilerCompatible,
  toCompilerDir,
  toCompilerSourceFile,
  toExecutable,
  toOtherSource,
  toSource,
  validateGame,
} from './game'

describe('game helpers', () => {
  it.each([
    [GameType.le, GameSource.scriptsFirst, GameSource.sourceFirst],
    [GameType.se, GameSource.sourceFirst, GameSource.scriptsFirst],
    [GameType.vr, GameSource.sourceFirst, GameSource.scriptsFirst],
    [GameType.fo4, GameSource.scriptsFirst, GameSource.sourceFirst],
    [GameType.sf, GameSource.scriptsFirst, GameSource.sourceFirst],
  ])('gives the sources of %s', (game, source, other) => {
    expect(toSource(game)).toBe(source)
    expect(toOtherSource(game)).toBe(other)
  })

  it('throws on an unknown game for the sources', () => {
    expect(() => toSource('Oblivion' as GameType)).toThrow()
  })

  it('gives each game its executable', () => {
    expect(toExecutable(GameType.le)).toBe('TESV.exe')
    expect(toExecutable(GameType.se)).toBe('SkyrimSE.exe')
    expect(toExecutable(GameType.vr)).toBe('SkyrimVR.exe')
    expect(toExecutable(GameType.fo4)).toBe('Fallout4.exe')
    expect(toExecutable(GameType.sf)).toBe('Starfield.exe')
  })

  it('finds the compiler folder and its marker file', () => {
    expect(toCompilerDir(GameType.sf)).toBe('Tools/Papyrus Compiler')
    expect(toCompilerDir(GameType.se)).toBe('Papyrus Compiler')
    expect(toCompilerSourceFile(GameType.fo4)).toBe('Base/Actor.psc')
    expect(toCompilerSourceFile(GameType.se)).toBe('Actor.psc')
  })

  it('lets Skyrim VR use the Special Edition compiler, and nothing else cross', () => {
    expect(isCompilerCompatible(GameType.vr, GameType.se)).toBe(true)
    expect(isCompilerCompatible(GameType.se, GameType.vr)).toBe(true)
    expect(isCompilerCompatible(GameType.fo4, GameType.fo4)).toBe(true)
    expect(isCompilerCompatible(GameType.le, GameType.se)).toBe(false)
    expect(isCompilerCompatible(GameType.sf, GameType.fo4)).toBe(false)
  })

  it('validates the settings', () => {
    expect(validateGame.flag('Starfield_Papyrus_Flags.flg')).toBe(true)
    expect(validateGame.flag('Other.flg')).toBe(false)
    expect(validateGame.gameType(GameType.sf)).toBe(true)
    expect(validateGame.gameType(undefined)).toBe(false)
    expect(validateGame.gamePath('   ')).toBe(false)
    expect(validateGame.compilerPath('C:/PapyrusCompiler.exe')).toBe(true)
  })
})
