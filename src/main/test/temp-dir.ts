/*
 * 2026 Kiyozz.
 */

import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'

export interface TempDir {
  root: string
  /** writes `content` at `relative`, creating its folders, returns the absolute path */
  file(relative: string, content?: string): Promise<string>
  dir(relative: string): Promise<string>
  cleanup(): Promise<void>
}

export async function createTempDir(): Promise<TempDir> {
  const root = await mkdtemp(join(tmpdir(), 'pca-test-'))

  return {
    root,
    async file(relative, content = '') {
      const absolute = join(root, relative)

      await mkdir(dirname(absolute), { recursive: true })
      await writeFile(absolute, content)

      return absolute
    },
    async dir(relative) {
      const absolute = join(root, relative)

      await mkdir(absolute, { recursive: true })

      return absolute
    },
    cleanup: () => rm(root, { recursive: true, force: true }),
  }
}
