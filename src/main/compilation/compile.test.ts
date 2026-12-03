/*
 * 2026 Kiyozz.
 */

import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { GameType, toCompilerDir, toExecutable, toFlag } from '#common/game.ts'
import { executeCommand } from '../command/execute'
import { CompilationException } from '../exceptions/compilation.exception'
import { ConfigurationException } from '../exceptions/configuration.exception'
import { createTempDir } from '../test/temp-dir'
import type { TempDir } from '../test/temp-dir'
import type { SettingsStore } from '../store/settings/store'
import { PapyrusCompilerService } from './compile'

vi.mock('../command/execute', () => ({ executeCommand: vi.fn() }))
// the real store opens electron-store, only its `get` is used here
vi.mock('../store/settings/store', () => ({ SettingsStore: class {} }))

const execute = vi.mocked(executeCommand)

let temp: TempDir

interface Setup {
  game: GameType
  output?: string
  /** folders created under Data, relative to it */
  dataDirs?: string[]
}

async function setup({ game, output = '', dataDirs = [] }: Setup) {
  const gamePath = temp.root
  await temp.file(toExecutable(game))
  const compilerPath = await temp.file(
    `${toCompilerDir(game)}/PapyrusCompiler.exe`,
  )

  for (const dir of dataDirs) {
    await temp.dir(join('Data', dir))
  }

  const settings = {
    game: { path: gamePath, type: game },
    compilation: { output, compilerPath, flag: toFlag(game) },
  }
  const store = {
    get: (key: keyof typeof settings) => settings[key],
  } as unknown as SettingsStore

  return { service: new PapyrusCompilerService(store), gamePath, compilerPath }
}

/** the -i="…" argument of the last command, split */
function lastImports(): string[] {
  const cmd = execute.mock.lastCall?.[0] ?? ''
  const imports = /-i="(?<imports>[^"]*)"/.exec(cmd)?.groups?.imports ?? ''

  return imports.split(';')
}

beforeEach(async () => {
  temp = await createTempDir()
  execute.mockResolvedValue({
    stdout: 'Compilation succeeded.\n1 succeeded, 0 failed.\n',
    stderr: '',
  })
})

afterEach(async () => {
  await temp.cleanup()
})

describe('PapyrusCompilerService.compile', () => {
  it('compiles a Skyrim SE script with its own folder first', async () => {
    const { service, gamePath, compilerPath } = await setup({
      game: GameType.se,
    })
    const script = await temp.file('Mods/MyMod/Scripts/Quest.psc')
    const scriptDir = join(temp.root, 'Mods/MyMod/Scripts')

    const result = await service.compile(script)

    expect(execute).toHaveBeenCalledWith(
      `"${compilerPath}" "Quest.psc" -optimize -i="${scriptDir};${join(gamePath, 'Data/Source/Scripts')}" -o="${join(gamePath, 'Data/Scripts')}" -f="TESV_Papyrus_Flags.flg"`,
      scriptDir,
    )
    expect(result).toEqual({
      output: 'Compilation succeeded.\n1 succeeded, 0 failed.',
      name: 'Quest.psc',
      pexPath: join(gamePath, 'Data/Scripts/Quest.pex'),
    })
  })

  it('imports the other Skyrim source folder when it exists, after the script folder', async () => {
    const { service, gamePath } = await setup({
      game: GameType.se,
      dataDirs: ['Scripts/Source'],
    })
    const script = await temp.file('Mods/MyMod/Quest.psc')

    await service.compile(script)

    expect(lastImports()).toEqual([
      join(temp.root, 'Mods/MyMod'),
      join(gamePath, 'Data/Scripts/Source'),
      join(gamePath, 'Data/Source/Scripts'),
    ])
  })

  it('does not import the same folder twice', async () => {
    const { service, gamePath } = await setup({ game: GameType.se })
    const script = await temp.file('Data/Source/Scripts/Quest.psc')

    await service.compile(script)

    expect(lastImports()).toEqual([join(gamePath, 'Data/Source/Scripts')])
  })

  it('uses the custom output folder', async () => {
    const output = join(temp.root, 'Out')
    const { service } = await setup({ game: GameType.le, output })
    const script = await temp.file('Mods/Quest.psc')

    const result = await service.compile(script)

    expect(execute.mock.lastCall?.[0]).toContain(`-o="${output}"`)
    expect(result.pexPath).toBe(join(output, 'Quest.pex'))
  })

  it('compiles to the output folder of the group over the one of the settings', async () => {
    const groupOutput = join(temp.root, 'MyMod/Scripts')
    const { service } = await setup({
      game: GameType.se,
      output: join(temp.root, 'Out'),
    })
    const script = await temp.file('Mods/Quest.psc')

    const result = await service.compile(script, { output: groupOutput })

    expect(execute.mock.lastCall?.[0]).toContain(`-o="${groupOutput}"`)
    expect(result.pexPath).toBe(join(groupOutput, 'Quest.pex'))
  })

  it('falls back to the output folder of the settings when the group one is blank', async () => {
    const output = join(temp.root, 'Out')
    const { service } = await setup({ game: GameType.se, output })
    const script = await temp.file('Mods/Quest.psc')

    const result = await service.compile(script, { output: '   ' })

    expect(execute.mock.lastCall?.[0]).toContain(`-o="${output}"`)
    expect(result.pexPath).toBe(join(output, 'Quest.pex'))
  })

  it('falls back to Data/Scripts when neither the group nor the settings has an output', async () => {
    const { service, gamePath } = await setup({ game: GameType.se })
    const script = await temp.file('Mods/Quest.psc')

    const result = await service.compile(script, { output: '' })

    expect(result.pexPath).toBe(join(gamePath, 'Data/Scripts/Quest.pex'))
  })

  it('compiles a namespaced Fallout 4 script with the Base and User roots', async () => {
    const { service, gamePath } = await setup({
      game: GameType.fo4,
      dataDirs: ['Scripts/Source/Base', 'Scripts/Source/User'],
    })
    const script = await temp.file(
      'Data/Scripts/Source/User/MyMod/Quest.psc',
      'Scriptname MyMod:Quest extends Quest',
    )
    const source = join(gamePath, 'Data/Scripts/Source')

    const result = await service.compile(script)

    expect(execute.mock.lastCall?.[0]).toContain('"MyMod:Quest"')
    expect(execute.mock.lastCall?.[0]).toContain(
      '-f="Institute_Papyrus_Flags.flg"',
    )
    expect(execute.mock.lastCall?.[1]).toBe(join(source, 'User'))
    expect(lastImports()).toEqual([
      join(source, 'User'),
      source,
      join(source, 'Base'),
    ])
    expect(result.pexPath).toBe(join(gamePath, 'Data/Scripts/MyMod/Quest.pex'))
  })

  it('skips the Fallout 4 roots that do not exist', async () => {
    const { service, gamePath } = await setup({ game: GameType.fo4 })
    const script = await temp.file('Mods/Quest.psc', 'Scriptname Quest')

    await service.compile(script)

    expect(lastImports()).toEqual([
      join(temp.root, 'Mods'),
      join(gamePath, 'Data/Scripts/Source'),
    ])
  })

  it('compiles a namespaced Starfield script with the source root only', async () => {
    const { service, gamePath } = await setup({
      game: GameType.sf,
      dataDirs: ['Scripts/Source/Base'],
    })
    const script = await temp.file(
      'Mods/MyMod/Sub/Quest.psc',
      'ScriptName MyMod:Sub:Quest',
    )

    const result = await service.compile(script)

    expect(execute.mock.lastCall?.[0]).toContain('"MyMod:Sub:Quest"')
    expect(execute.mock.lastCall?.[0]).toContain(
      '-f="Starfield_Papyrus_Flags.flg"',
    )
    expect(lastImports()).toEqual([
      join(temp.root, 'Mods'),
      join(gamePath, 'Data/Scripts/Source'),
    ])
    expect(result.pexPath).toBe(
      join(gamePath, 'Data/Scripts/MyMod/Sub/Quest.pex'),
    )
  })

  it('refuses to run without the compiler', async () => {
    const { service, compilerPath } = await setup({ game: GameType.se })
    await temp.cleanup()
    await temp.file(toExecutable(GameType.se))
    const script = await temp.file('Quest.psc')

    await expect(service.compile(script)).rejects.toThrow(
      new ConfigurationException(`${compilerPath} does not exist`),
    )
    expect(execute).not.toHaveBeenCalled()
  })

  it('throws the compiler errors when a script fails', async () => {
    const { service } = await setup({ game: GameType.se })
    const script = await temp.file('Quest.psc')
    execute.mockResolvedValue({
      stdout: '0 succeeded, 1 failed.',
      stderr: 'Quest.psc(3,1): no viable alternative',
    })

    await expect(service.compile(script)).rejects.toBeInstanceOf(
      CompilationException,
    )
  })

  it('explains a command line that is too long', async () => {
    const { service } = await setup({ game: GameType.se })
    const script = await temp.file('Quest.psc')
    execute.mockRejectedValue(new Error('spawn ENAMETOOLONG'))

    await expect(service.compile(script)).rejects.toThrow(
      /Command line is too long/,
    )
  })
})
