/*
 * 2026 Kiyozz.
 */

import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { GameType } from '#common/game.ts'
import { createTempDir } from '../test/temp-dir'
import type { TempDir } from '../test/temp-dir'
import { resolveScript } from './script-namespace.util'

let temp: TempDir

beforeEach(async () => {
  temp = await createTempDir()
})

afterEach(async () => {
  await temp.cleanup()
})

describe('resolveScript', () => {
  it('ignores the namespace for the Skyrim games', async () => {
    const script = await temp.file(
      'Source/MyMod/Quest.psc',
      'ScriptName MyMod:Quest extends Quest',
    )

    for (const game of [GameType.le, GameType.se, GameType.vr]) {
      expect(await resolveScript(script, game)).toEqual({
        name: 'Quest.psc',
        importDir: join(temp.root, 'Source/MyMod'),
        namespace: undefined,
      })
    }
  })

  it.each([GameType.fo4, GameType.sf])(
    'gives the namespaced name and the namespace root to %s',
    async (game) => {
      const script = await temp.file(
        'User/MyMod/Sub/Quest.psc',
        'Scriptname MyMod:Sub:Quest extends Quest',
      )

      expect(await resolveScript(script, game)).toEqual({
        name: 'MyMod:Sub:Quest',
        importDir: join(temp.root, 'User'),
        namespace: 'MyMod:Sub',
      })
    },
  )

  it('compiles a script without namespace by its file name', async () => {
    const script = await temp.file(
      'User/Quest.psc',
      'Scriptname Quest extends Quest',
    )

    expect(await resolveScript(script, GameType.fo4)).toEqual({
      name: 'Quest.psc',
      importDir: join(temp.root, 'User'),
      namespace: undefined,
    })
  })

  it('falls back to no namespace when the folders do not mirror it', async () => {
    const script = await temp.file(
      'User/Elsewhere/Quest.psc',
      'Scriptname MyMod:Quest extends Quest',
    )

    expect(await resolveScript(script, GameType.fo4)).toEqual({
      name: 'Quest.psc',
      importDir: join(temp.root, 'User/Elsewhere'),
      namespace: undefined,
    })
  })

  it('matches the namespace folders whatever their case', async () => {
    const script = await temp.file(
      'User/mymod/Quest.psc',
      'SCRIPTNAME MyMod:Quest',
    )

    expect(await resolveScript(script, GameType.fo4)).toMatchObject({
      name: 'MyMod:Quest',
      importDir: join(temp.root, 'User'),
    })
  })

  it('skips comments, blank lines and CRLF before the declaration', async () => {
    const script = await temp.file(
      'User/MyMod/Quest.psc',
      [
        '; a line comment',
        '',
        ';/ a block comment',
        '   Scriptname Fake:Quest',
        '/;',
        ';/ one line block /;',
        '  ScriptName MyMod:Quest extends Quest Conditional',
      ].join('\r\n'),
    )

    expect(await resolveScript(script, GameType.fo4)).toMatchObject({
      name: 'MyMod:Quest',
      namespace: 'MyMod',
    })
  })

  it('ignores a declaration that is not the first statement', async () => {
    const script = await temp.file(
      'User/MyMod/Quest.psc',
      'Import Debug\nScriptname MyMod:Quest',
    )

    expect(await resolveScript(script, GameType.fo4)).toMatchObject({
      name: 'Quest.psc',
      namespace: undefined,
    })
  })

  it('falls back to no namespace when the file cannot be read', async () => {
    const script = join(temp.root, 'User/MyMod/Missing.psc')

    expect(await resolveScript(script, GameType.fo4)).toEqual({
      name: 'Missing.psc',
      importDir: join(temp.root, 'User/MyMod'),
      namespace: undefined,
    })
  })

  it('handles an empty file', async () => {
    const script = await temp.file('User/MyMod/Quest.psc', '')

    expect(await resolveScript(script, GameType.sf)).toMatchObject({
      name: 'Quest.psc',
      namespace: undefined,
    })
  })
})
