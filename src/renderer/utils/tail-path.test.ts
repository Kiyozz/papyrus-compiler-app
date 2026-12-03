/*
 * 2026 Kiyozz.
 */

import { describe, expect, it } from 'vitest'
import { tailPath } from './tail-path'

describe('tailPath', () => {
  it.each([
    ['C:\\Mods\\MyMod\\Scripts', 'MyMod\\Scripts'],
    ['C:\\Mods\\MyMod\\Scripts\\', 'MyMod\\Scripts'],
    ['/home/user/mods/MyMod/Scripts', 'MyMod/Scripts'],
    ['Scripts', 'Scripts'],
  ])('%s ends with %s', (path, expected) => {
    expect(tailPath(path)).toBe(expected)
  })

  it('keeps the number of segments asked for', () => {
    expect(tailPath('C:\\Mods\\MyMod\\Scripts', 1)).toBe('Scripts')
  })
})
