/*
 * 2026 Kiyozz.
 */

import { describe, expect, it } from 'vitest'
import { Group } from './group'

const script = { name: 'Quest.psc', path: 'C:/Mods/Quest.psc' }

describe('Group', () => {
  it('saves only the name and path of its scripts', () => {
    const group = new Group('MyMod', [
      { ...script, id: '1', status: 'idle' } as typeof script,
    ])

    expect(group.toConfig()).toEqual({ name: 'MyMod', scripts: [script] })
  })

  it('saves its output folder, trimmed', () => {
    const group = new Group('MyMod', [script], '  C:/Mods/MyMod  ')

    expect(group.hasOutput).toBe(true)
    expect(group.toConfig()).toEqual({
      name: 'MyMod',
      scripts: [script],
      output: 'C:/Mods/MyMod',
    })
  })

  it('leaves out a blank output folder', () => {
    const group = new Group('MyMod', [script], '   ')

    expect(group.hasOutput).toBe(false)
    expect(group.toConfig()).not.toHaveProperty('output')
  })
})
