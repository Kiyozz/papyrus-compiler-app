/*
 * 2026 Kiyozz.
 */

import { watch, type FSWatcher } from 'node:fs'
import { stat } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'
import { is } from 'electron-util'
import { Logger } from '../logger'

const logger = new Logger('ScriptWatcher')

async function mtimeOf(path: string): Promise<number | undefined> {
  try {
    return (await stat(path)).mtimeMs
  } catch {
    return undefined
  }
}

/** Windows paths ignore case, a script saved as Foo.psc is still foo.psc */
function toKey(path: string): string {
  const absolute = resolve(path)

  return is.windows ? absolute.toLowerCase() : absolute
}

interface WatchedScript {
  /** the path as the renderer gave it, handed back on change */
  path: string
  /** modification time of the last save reported, to drop repeated events */
  mtime?: number
  timer?: NodeJS.Timeout
}

export interface ScriptWatcherOptions {
  /** quiet time after the last write before a script counts as saved, in ms */
  delay?: number
}

/**
 * Tells when watched scripts are saved.
 *
 * The folders of the scripts are watched, not the scripts themselves: most
 * editors save by writing a temporary file and renaming it over the script,
 * which replaces the file a per-file watcher was bound to. A single save also
 * fires several events, one per write, so a script counts as saved once it
 * has been quiet for `delay`, and only when its modification time moved.
 */
export class ScriptWatcher {
  readonly #onChange: (path: string) => void
  readonly #delay: number
  readonly #scripts = new Map<string, WatchedScript>()
  readonly #folders = new Map<string, FSWatcher>()

  constructor(
    onChange: (path: string) => void,
    { delay = 300 }: ScriptWatcherOptions = {},
  ) {
    this.#onChange = onChange
    this.#delay = delay
  }

  /** the scripts watched, as they were given */
  get watched(): string[] {
    return [...this.#scripts.values()].map((script) => script.path)
  }

  /** watches `paths` and only them, an empty list stops watching */
  async set(paths: string[]): Promise<void> {
    const wanted = new Map(paths.map((path) => [toKey(path), path]))

    for (const [key, script] of this.#scripts) {
      if (!wanted.has(key)) {
        clearTimeout(script.timer)
        this.#scripts.delete(key)
      }
    }

    await Promise.all(
      [...wanted]
        .filter(([key]) => !this.#scripts.has(key))
        .map(async ([key, path]) => {
          // the save to report is the next one, not the one already on disk
          const script: WatchedScript = { path, mtime: await mtimeOf(path) }

          this.#scripts.set(key, script)
        }),
    )

    this.#syncFolders()

    logger.debug('watching', this.#scripts.size, 'scripts')
  }

  close(): void {
    for (const script of this.#scripts.values()) {
      clearTimeout(script.timer)
    }

    this.#scripts.clear()
    this.#syncFolders()
  }

  #syncFolders(): void {
    const folders = new Set(
      [...this.#scripts.keys()].map((key) => dirname(key)),
    )

    for (const [folder, watcher] of this.#folders) {
      if (!folders.has(folder)) {
        watcher.close()
        this.#folders.delete(folder)
      }
    }

    for (const folder of folders) {
      if (!this.#folders.has(folder)) {
        this.#watchFolder(folder)
      }
    }
  }

  #watchFolder(folder: string): void {
    try {
      const watcher = watch(folder, (_event, filename) => {
        if (filename === null) {
          // the platform did not say which file: check them all
          for (const key of this.#scripts.keys()) {
            if (dirname(key) === folder) {
              this.#schedule(key)
            }
          }

          return
        }

        this.#schedule(toKey(join(folder, filename)))
      })

      watcher.on('error', (e) => {
        // the folder was removed or became unreadable, its scripts with it
        logger.warn('stopped watching the folder', folder, e.message)
        watcher.close()
        this.#folders.delete(folder)
      })

      this.#folders.set(folder, watcher)
    } catch (e) {
      logger.warn('cannot watch the folder', folder, (e as Error).message)
    }
  }

  #schedule(key: string): void {
    const script = this.#scripts.get(key)

    if (script === undefined) {
      return
    }

    clearTimeout(script.timer)
    script.timer = setTimeout(() => void this.#check(key), this.#delay)
  }

  async #check(key: string): Promise<void> {
    const script = this.#scripts.get(key)

    if (script === undefined) {
      return
    }

    script.timer = undefined

    const mtime = await mtimeOf(script.path)

    // gone (deleted, or between the two steps of a save) or not modified
    if (mtime === undefined || mtime === script.mtime) {
      return
    }

    // the script can have been unwatched while its stat was pending
    if (this.#scripts.get(key) !== script) {
      return
    }

    script.mtime = mtime
    logger.info('script saved', script.path)
    this.#onChange(script.path)
  }
}
