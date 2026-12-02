/*
 * 2026 Kiyozz.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { sanitize, sanitizeProperties } from './sanitize'

const user = vi.hoisted(() => ({
  homedir: '/home/jdoe',
  username: 'jdoe',
}))

vi.mock('node:os', async (importOriginal) => {
  const os = await importOriginal<typeof import('node:os')>()

  return {
    ...os,
    homedir: () => user.homedir,
    userInfo: () => ({ ...os.userInfo(), username: user.username }),
  }
})

beforeEach(() => {
  user.homedir = '/home/jdoe'
  user.username = 'jdoe'
})

describe('sanitize', () => {
  it('keeps only the file name of a Windows path', () => {
    expect(
      sanitize('cannot read C:\\Users\\Someone\\Documents\\Mods\\Quest.psc'),
    ).toBe('cannot read Quest.psc')
    expect(sanitize('at D:/Games/Skyrim/Data/Scripts/Quest.pex')).toBe(
      'at Quest.pex',
    )
  })

  it('keeps only the file name of a network path', () => {
    expect(sanitize('open \\\\nas\\share\\mods\\Quest.psc failed')).toBe(
      'open Quest.psc failed',
    )
  })

  it('keeps only the file, line and column of a stack frame url', () => {
    expect(
      sanitize(
        'at render (file:///C:/Users/Someone/AppData/Local/PCA/app.asar/assets/chunk.js:1:2301)',
      ),
    ).toBe('at render (chunk.js:1:2301)')
  })

  it('hides the user folder of a unix path', () => {
    expect(sanitize('ENOENT /home/other/mods/Quest.psc')).toBe(
      'ENOENT ~/mods/Quest.psc',
    )
    expect(sanitize('ENOENT /Users/other/mods/Quest.psc')).toBe(
      'ENOENT ~/mods/Quest.psc',
    )
  })

  it('removes the current user name wherever it appears, whatever its case', () => {
    expect(sanitize('logged in as JDoe on jdoe-pc')).toBe(
      'logged in as ~ on ~-pc',
    )
  })

  it('removes a home folder holding spaces', () => {
    user.homedir = 'C:\\Users\\John Doe'
    user.username = 'John Doe'

    expect(sanitize('C:\\Users\\John Doe\\mods\\Quest.psc')).not.toContain(
      'John',
    )
  })

  it('keeps a user name of less than three letters', () => {
    user.homedir = '/h'
    user.username = 'jd'

    expect(sanitize('jdk and jdbc')).toBe('jdk and jdbc')
  })

  it('leaves a message without path untouched', () => {
    expect(sanitize('0 succeeded, 1 failed')).toBe('0 succeeded, 1 failed')
  })
})

describe('sanitizeProperties', () => {
  it('sanitizes every string, deeply, and keeps the other values', () => {
    expect(
      sanitizeProperties({
        error: 'C:\\Users\\Someone\\Quest.psc',
        scripts: 3,
        active: true,
        nothing: null,
        nested: { stack: ['at /home/other/a.js', 4] },
      }),
    ).toEqual({
      error: 'Quest.psc',
      scripts: 3,
      active: true,
      nothing: null,
      nested: { stack: ['at ~/a.js', 4] },
    })
  })

  it('does not rewrite the keys', () => {
    expect(sanitizeProperties({ 'C:\\Users\\x\\key': 'value' })).toEqual({
      'C:\\Users\\x\\key': 'value',
    })
  })
})
