/*
 * 2026 Kiyozz.
 */

// Screenshots of the output folder of a group (issue #6).

import path from 'node:path'

export const config = ({ mods, touch }) => {
  const group = (name, folder, scripts, output) => ({
    name,
    ...(output ? { output } : {}),
    scripts: scripts.map((s) => {
      const file = path.join(mods, folder, 'Scripts/Source', `${s}.psc`)
      touch(file)

      return { name: `${s}.psc`, path: file }
    }),
  })

  return {
    groups: [
      group(
        'Frostfall',
        'Frostfall',
        ['_Frost_PlayerScript', '_Frost_WeatherCheck', '_Frost_ClothingSystem'],
        path.join(mods, 'Frostfall/Scripts'),
      ),
      group('Immersive Armors', 'ImmersiveArmors', ['IA_Config', 'IA_Leveled']),
    ],
  }
}

export default async ({ win, shot }) => {
  const nav = (label) =>
    win.locator('a').filter({ hasText: label }).first().click()

  await nav('Groupes')
  await win.getByText('Frostfall').first().waitFor()
  await shot('1-groups')

  await win
    .locator('li')
    .filter({ hasText: 'Frostfall' })
    .locator('button')
    .first()
    .click()
  await win.getByRole('menuitem', { name: 'Modifier' }).click()
  await win.locator('#group-output').waitFor()
  await shot('2-group-dialog')
  await win.keyboard.press('Escape')

  await nav('Compilation')
  for (const g of ['Frostfall', 'Immersive Armors']) {
    await win.getByRole('button', { name: 'Groupe' }).click()
    await win.getByRole('menuitem', { name: g }).click()
  }
  await shot('3-compilation-loaded')

  await win.getByRole('button', { name: 'Lancer' }).click()
  await win.waitForTimeout(2500)
  await win.getByText('Frostfall/Scripts').first().hover()
  await win.waitForTimeout(1200)
  await shot('4-compilation-done')
}
