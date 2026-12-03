/*
 * 2026 Kiyozz.
 */

import { describe, expect, it } from 'vitest'
import type { Group } from '#common/types/group.ts'
import { validateGroup } from './group.validator'

const scripts = [{ name: 'Quest.psc', path: 'C:/Mods/Quest.psc' }]

describe('validateGroup', () => {
  it('accepts a group saved before groups had an output folder', () => {
    expect(validateGroup({ name: 'MyMod', scripts })).toBe(true)
  })

  it('accepts a group with an output folder', () => {
    expect(
      validateGroup({ name: 'MyMod', scripts, output: 'C:/Mods/MyMod' }),
    ).toBe(true)
  })

  it('rejects an output folder that is not a string', () => {
    expect(
      validateGroup({ name: 'MyMod', scripts, output: 42 } as unknown as Group),
    ).toBe(false)
  })

  it('rejects a group without a name', () => {
    expect(validateGroup({ name: '  ', scripts })).toBe(false)
  })
})
