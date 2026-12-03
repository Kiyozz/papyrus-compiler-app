/*
 * 2026 Kiyozz.
 */

import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createTempDir } from '../test/temp-dir'
import type { TempDir } from '../test/temp-dir'
import { ensureDir, exists } from './path'

let temp: TempDir

beforeEach(async () => {
  temp = await createTempDir()
})

afterEach(async () => {
  await temp.cleanup()
})

describe('exists', () => {
  it('finds a file and a folder that exist', async () => {
    const file = await temp.file('Data/Scripts/Source/Actor.psc')

    expect(exists(file)).toBe(true)
    expect(exists(join(temp.root, 'Data/Scripts'))).toBe(true)
  })

  it('reports a missing file as missing', () => {
    expect(exists(join(temp.root, 'Data/SKSE.psc'))).toBe(false)
    expect(exists(join(temp.root, 'Nope/Data/SKSE.psc'))).toBe(false)
  })

  // the stat of a file only the MO2 virtual file system knows can fail while
  // the listing of its folder shows it: here, a stat that misses because of
  // the case stands for it, the listing then has to find the file
  it('falls back to the listing of the parent folder, ignoring case', async () => {
    await temp.file('Data/Scripts/Source/SKSE.psc')
    const differentCase = join(temp.root, 'Data/Scripts/Source/skse.PSC')

    // on a case sensitive file system, a stat cannot see it
    if (existsSync(differentCase)) return

    expect(exists(differentCase)).toBe(true)
  })

  it('does not take the root folder for a listed entry', () => {
    expect(exists('/')).toBe(true)
  })
})

describe('ensureDir', () => {
  it('creates the folder and its missing parents', async () => {
    const folder = join(temp.root, 'Data/Scripts/Source/User')

    await ensureDir(folder)

    expect(existsSync(folder)).toBe(true)
  })

  it('leaves a folder that already exists alone', async () => {
    const folder = await temp.dir('Data/Scripts')
    await temp.file('Data/Scripts/Quest.pex', 'pex')

    await ensureDir(folder)

    expect(existsSync(join(folder, 'Quest.pex'))).toBe(true)
  })
})
