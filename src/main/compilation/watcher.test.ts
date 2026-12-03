/*
 * 2026 Kiyozz.
 */

import { rename, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createTempDir } from '../test/temp-dir'
import type { TempDir } from '../test/temp-dir'
import { ScriptWatcher } from './watcher'

const DELAY = 50
/** long enough for the watcher to have fired, had it to */
const QUIET = DELAY * 6

/**
 * Writes `content` at `path`, a little after the last write: Linux stamps the
 * modification time with a coarse clock, two writes within a few milliseconds
 * share it and the second one would not count as a save.
 */
async function save(path: string, content: string): Promise<void> {
  await sleep(20)
  await writeFile(path, content)
}

let temp: TempDir
let onChange: ReturnType<typeof vi.fn<(path: string) => void>>
let watcher: ScriptWatcher

beforeEach(async () => {
  temp = await createTempDir()
  onChange = vi.fn<(path: string) => void>()
  watcher = new ScriptWatcher(onChange, { delay: DELAY })
})

afterEach(async () => {
  watcher.close()
  await temp.cleanup()
})

describe('ScriptWatcher', () => {
  it('reports a save of a watched script', async () => {
    const script = await temp.file('Source/Scripts/Foo.psc', 'v1')

    await watcher.set([script])
    await save(script, 'v2')

    await vi.waitFor(() => expect(onChange).toHaveBeenCalledWith(script))
  })

  it('reports the burst of writes of one save once', async () => {
    const script = await temp.file('Foo.psc', 'v1')

    await watcher.set([script])
    await save(script, 'v2')
    // the writes of one save follow each other with no pause
    await writeFile(script, 'v3')
    await writeFile(script, 'v4')

    await vi.waitFor(() => expect(onChange).toHaveBeenCalled())
    await sleep(QUIET)

    expect(onChange).toHaveBeenCalledOnce()
  })

  it('reports each save', async () => {
    const script = await temp.file('Foo.psc', 'v1')

    await watcher.set([script])
    await save(script, 'v2')
    await vi.waitFor(() => expect(onChange).toHaveBeenCalledTimes(1))
    await save(script, 'v3')

    await vi.waitFor(() => expect(onChange).toHaveBeenCalledTimes(2))
  })

  it('follows a save that replaces the file, as most editors do', async () => {
    const script = await temp.file('Foo.psc', 'v1')
    const tmp = join(temp.root, 'Foo.psc.tmp')

    await watcher.set([script])

    for (const content of ['v2', 'v3']) {
      // oxlint-disable-next-line no-await-in-loop
      await save(tmp, content)
      // oxlint-disable-next-line no-await-in-loop
      await rename(tmp, script)
      // oxlint-disable-next-line no-await-in-loop
      await vi.waitFor(() => expect(onChange).toHaveBeenCalledWith(script))
      onChange.mockClear()
    }
  })

  it('ignores a save that leaves the content as it was', async () => {
    const script = await temp.file('Foo.psc', 'v1')

    await watcher.set([script])
    await save(script, 'v1')
    await sleep(QUIET)

    expect(onChange).not.toHaveBeenCalled()
  })

  it('ignores a save that writes back the content last compiled', async () => {
    const script = await temp.file('Foo.psc', 'v1')

    await watcher.set([script])
    await save(script, 'v2')
    await vi.waitFor(() => expect(onChange).toHaveBeenCalledOnce())
    await save(script, 'v2')
    await sleep(QUIET)

    expect(onChange).toHaveBeenCalledOnce()
  })

  it('reports a change after a save without one', async () => {
    const script = await temp.file('Foo.psc', 'v1')

    await watcher.set([script])
    await save(script, 'v1')
    await sleep(QUIET)
    await save(script, 'v2')

    await vi.waitFor(() => expect(onChange).toHaveBeenCalledWith(script))
  })

  it('ignores the other files of the folder', async () => {
    const script = await temp.file('Foo.psc', 'v1')
    const other = await temp.file('Bar.psc', 'v1')

    await watcher.set([script])
    await save(other, 'v2')
    await sleep(QUIET)

    expect(onChange).not.toHaveBeenCalled()
  })

  it('does not report a script that was only removed', async () => {
    const script = await temp.file('Foo.psc', 'v1')

    await watcher.set([script])
    await temp.cleanup()
    await sleep(QUIET)

    expect(onChange).not.toHaveBeenCalled()
  })

  it('stops reporting the scripts left out of a new list', async () => {
    const kept = await temp.file('A/Kept.psc', 'v1')
    const dropped = await temp.file('B/Dropped.psc', 'v1')

    await watcher.set([kept, dropped])
    await watcher.set([kept])

    expect(watcher.watched).toEqual([kept])

    await save(dropped, 'v2')
    await save(kept, 'v2')

    await vi.waitFor(() => expect(onChange).toHaveBeenCalledWith(kept))
    await sleep(QUIET)

    expect(onChange).not.toHaveBeenCalledWith(dropped)
  })

  it('stops reporting a save pending when the list is emptied', async () => {
    const script = await temp.file('Foo.psc', 'v1')

    await watcher.set([script])
    await save(script, 'v2')
    await watcher.set([])
    await sleep(QUIET)

    expect(onChange).not.toHaveBeenCalled()
    expect(watcher.watched).toEqual([])
  })

  it('stops reporting once closed', async () => {
    const script = await temp.file('Foo.psc', 'v1')

    await watcher.set([script])
    watcher.close()
    await save(script, 'v2')
    await sleep(QUIET)

    expect(onChange).not.toHaveBeenCalled()
  })
})
