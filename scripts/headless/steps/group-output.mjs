/*
 * 2026 Kiyozz.
 */

// Screenshots and demo of the output folder of a group (issue #6): Frostfall
// gets a folder of its own, Immersive Armors keeps the one of the settings.

import path from 'node:path'

export const config = ({ mods, touch }) => {
  const group = (name, folder, scripts) => ({
    name,
    scripts: scripts.map((s) => {
      const file = path.join(mods, folder, 'Scripts/Source', `${s}.psc`)
      touch(file)

      return { name: `${s}.psc`, path: file }
    }),
  })

  return {
    groups: [
      group('Frostfall', 'Frostfall', [
        '_Frost_PlayerScript',
        '_Frost_WeatherCheck',
        '_Frost_ClothingSystem',
      ]),
      group('Immersive Armors', 'ImmersiveArmors', ['IA_Config', 'IA_Leveled']),
    ],
  }
}

export default async ({ win, shot, pause, fixture }) => {
  const nav = async (label) => {
    await win.locator('a').filter({ hasText: label }).first().click()
    await pause()
  }

  await pause()
  await nav('Groupes')
  await win.getByText('Frostfall').first().waitFor()

  await win
    .locator('li')
    .filter({ hasText: 'Frostfall' })
    .locator('button')
    .first()
    .click()
  await pause(500)
  await win.getByRole('menuitem', { name: 'Modifier' }).click()
  await pause()

  const output = win.locator('#group-output')
  await output.click()
  await output.pressSequentially(path.join(fixture.mods, 'Frostfall/Scripts'), {
    delay: 25,
  })
  await shot('2-group-dialog')
  await pause()
  await win.getByRole('button', { name: 'Modifier' }).click()
  await pause()
  await shot('1-groups')

  await nav('Compilation')
  for (const g of ['Frostfall', 'Immersive Armors']) {
    await win.getByRole('button', { name: 'Groupe' }).click()
    await pause(500)
    await win.getByRole('menuitem', { name: g }).click()
    await pause()
  }
  await shot('3-compilation-loaded')

  await win.getByRole('button', { name: 'Lancer' }).click()
  await win.waitForTimeout(2000)
  await win.getByText('Frostfall/Scripts').first().hover()
  await win.waitForTimeout(1200)
  await shot('4-compilation-done')
  await pause(1500)
}
