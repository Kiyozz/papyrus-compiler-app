/*
 * 2026 Kiyozz.
 */

import { spawn } from 'node:child_process'
import { shell } from 'electron'
import { EditorType } from '#common/editor.ts'
import type { SourceLocation } from '#common/editor.ts'
import { inject } from '#main/inject.ts'
import { Logger } from '#main/logger.ts'
import * as path from '#main/path/path.ts'
import { SettingsStore } from '#main/store/settings/store.ts'
import { toCustomCommand, toVscodeUrl } from './editor-command'

/** Opens a script at a position of the compiler output, in the editor of the settings */
@inject()
export class Editor {
  readonly #logger = new Logger('Editor')
  readonly #settingsStore: SettingsStore

  constructor(settingsStore: SettingsStore) {
    this.#settingsStore = settingsStore
  }

  /**
   * `base` resolves a relative `file`: the folder of the compiled script.
   * Only an existing .psc is opened, the location comes from the compiler
   * output, which the renderer hands back.
   */
  async open(location: SourceLocation, base?: string): Promise<boolean> {
    const file =
      path.isAbsolute(location.file) || base === undefined
        ? location.file
        : path.join(base, location.file)
    const target: SourceLocation = {
      file,
      line: Math.max(1, Math.trunc(location.line) || 1),
      column: Math.max(1, Math.trunc(location.column) || 1),
    }

    if (!/\.psc$/i.test(file) || !path.isAbsolute(file) || !path.exists(file)) {
      this.#logger.warn('the script to open does not exist', file)

      return false
    }

    const { type, command } = this.#settingsStore.get('editor')

    this.#logger.debug('opening in the editor', type, target)

    try {
      switch (type) {
        case EditorType.vscode:
          await shell.openExternal(toVscodeUrl(target))

          return true
        case EditorType.custom:
          return await this.#run(command, target)
        default: {
          const error = await shell.openPath(file)

          if (error !== '') {
            this.#logger.error('cannot open the script', file, error)
          }

          return error === ''
        }
      }
    } catch (e) {
      this.#logger.error('cannot open the script in the editor', type, e)

      return false
    }
  }

  #run(template: string, location: SourceLocation): Promise<boolean> {
    const command = toCustomCommand(template, location)

    if (command === null) {
      this.#logger.warn('the editor command is empty')

      return Promise.resolve(false)
    }

    return new Promise((resolve) => {
      // no shell: the file path never goes through one
      const child = spawn(command.program, command.args, {
        detached: true,
        stdio: 'ignore',
        windowsHide: false,
      })

      child.once('error', (e) => {
        this.#logger.error('cannot run the editor command', command.program, e)
        resolve(false)
      })
      child.once('spawn', () => {
        child.unref()
        resolve(true)
      })
    })
  }
}
