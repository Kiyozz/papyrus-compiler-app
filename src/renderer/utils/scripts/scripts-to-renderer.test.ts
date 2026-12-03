/*
 * 2026 Kiyozz.
 */

import { describe, expect, it } from 'vitest'
import { scriptsToRenderer } from './scripts-to-renderer'

const script = { name: 'Quest.psc', path: 'C:/Mods/Quest.psc' }

describe('scriptsToRenderer', () => {
  it('gives the scripts of a group its output folder', () => {
    const [loaded] = scriptsToRenderer([], [script], ' C:/Mods/MyMod ')

    expect(loaded?.output).toBe('C:/Mods/MyMod')
  })

  it('gives no output folder when the group has none', () => {
    const [loaded] = scriptsToRenderer([], [script], '')

    expect(loaded).not.toHaveProperty('output')
  })
})
