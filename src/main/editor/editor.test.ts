/*
 * 2026 Kiyozz.
 */

import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import process from 'node:process'
import { setTimeout as sleep } from 'node:timers/promises'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { shell } from 'electron'
import { EditorType } from '#common/editor.ts'
import { createTempDir } from '../test/temp-dir'
import type { TempDir } from '../test/temp-dir'
import type { SettingsStore } from '../store/settings/store'
import { Editor } from './editor'

vi.mock('electron', () => ({
  shell: { openExternal: vi.fn(), openPath: vi.fn() },
}))
// the real store opens electron-store, only its `get` is used here
vi.mock('../store/settings/store', () => ({ SettingsStore: class {} }))

let temp: TempDir
let script: string

const editorFor = (type: EditorType, command = '') =>
  new Editor({
    get: () => ({ type, command }),
  } as unknown as SettingsStore)

beforeEach(async () => {
  temp = await createTempDir()
  script = await temp.file('My Mod/Source/Scripts/MyQuest.psc')
})

afterEach(() => temp.cleanup())

describe('Editor', () => {
  it('opens VS Code at the line and column', async () => {
    vi.mocked(shell.openExternal).mockResolvedValue()

    await expect(
      editorFor(EditorType.vscode).open({ file: script, line: 42, column: 8 }),
    ).resolves.toBe(true)

    const url = vi.mocked(shell.openExternal).mock.calls[0]?.[0]

    expect(url).toMatch(
      /^vscode:\/\/file\/.*My%20Mod\/Source\/Scripts\/MyQuest\.psc:42:8$/,
    )
  })

  it('opens the script with the default application', async () => {
    vi.mocked(shell.openPath).mockResolvedValue('')

    await expect(
      editorFor(EditorType.system).open({ file: script, line: 1, column: 1 }),
    ).resolves.toBe(true)
    expect(shell.openPath).toHaveBeenCalledWith(script)
  })

  it('reports a default application that fails', async () => {
    vi.mocked(shell.openPath).mockResolvedValue('no application')

    await expect(
      editorFor(EditorType.system).open({ file: script, line: 1, column: 1 }),
    ).resolves.toBe(false)
  })

  it('resolves a relative path from the folder of the script', async () => {
    vi.mocked(shell.openPath).mockResolvedValue('')

    await expect(
      editorFor(EditorType.system).open(
        { file: 'MyQuest.psc', line: 1, column: 1 },
        join(temp.root, 'My Mod/Source/Scripts'),
      ),
    ).resolves.toBe(true)
    expect(shell.openPath).toHaveBeenCalledWith(script)
  })

  it.each([
    ['a missing script', () => join(temp.root, 'Missing.psc')],
    ['a file that is not a script', () => temp.file('notes.txt')],
  ])('opens nothing for %s', async (_, file) => {
    await expect(
      editorFor(EditorType.system).open({
        file: await file(),
        line: 1,
        column: 1,
      }),
    ).resolves.toBe(false)
    expect(shell.openPath).not.toHaveBeenCalled()
  })

  it('runs the custom command with the script, its line and column', async () => {
    const out = join(temp.root, 'args.json')
    const recorder = await temp.file(
      'recorder.mjs',
      `import { writeFileSync } from 'node:fs'\nwriteFileSync(${JSON.stringify(out)}, JSON.stringify(process.argv.slice(2)))\n`,
    )
    const command = `"${process.execPath}" "${recorder}" -n{line} -c{column} "{file}"`

    await expect(
      editorFor(EditorType.custom, command).open({
        file: script,
        line: 42,
        column: 8,
      }),
    ).resolves.toBe(true)

    let args: string | undefined

    for (let i = 0; i < 50 && args === undefined; i++) {
      await sleep(50)
      args = await readFile(out, 'utf8').catch(() => undefined)
    }

    expect(JSON.parse(args ?? '[]')).toEqual(['-n42', '-c8', script])
  })

  it('reports a custom command that cannot run', async () => {
    await expect(
      editorFor(EditorType.custom, '"/nowhere/editor" {file}').open({
        file: script,
        line: 1,
        column: 1,
      }),
    ).resolves.toBe(false)
  })

  it('reports an empty custom command', async () => {
    await expect(
      editorFor(EditorType.custom, ' ').open({
        file: script,
        line: 1,
        column: 1,
      }),
    ).resolves.toBe(false)
  })
})
