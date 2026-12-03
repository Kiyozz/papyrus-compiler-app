/*
 * 2026 Kiyozz.
 */

// Screenshots and demo of the clickable compiler errors: a script fails, its
// errors in the logs open the editor at their line and column.
//
// The editor is a custom command that records what it is given: the video
// cannot show an editor, a caption shows what it received instead.

import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'

const scripts = ['MyModQuestScript', 'MyModMCM', 'MyModPlayerAlias']
const failing = 'MyModMCM'

export const config = ({ mods, game, work, touch }) => {
  const source = path.join(mods, 'My Mod/Scripts/Source')

  for (const s of scripts) {
    touch(path.join(source, `${s}.psc`), `Scriptname ${s} extends Quest\n`)
  }

  // the fake compiler of screenshots.mjs, failing on one script the way the
  // real one does: messages on stderr, the path of the script in front
  touch(
    path.join(game, 'Papyrus Compiler/PapyrusCompiler.exe'),
    `#!/bin/sh
name="$1"; out=""
for a in "$@"; do case "$a" in -o=*) out="\${a#-o=}";; esac; done
base="\${name%.psc}"
if [ "$base" = "${failing}" ]; then
  echo "Starting 1 compile threads for 1 files..."
  echo "Compiling \\"$base\\"..."
  echo "$PWD/$base.psc(42,8): variable PlayerRef is undefined" >&2
  echo "$PWD/$base.psc(57,21): type mismatch on parameter 1 (did you forget a cast?)" >&2
  echo "No output generated for $base, compilation failed." >&2
  echo "Batch compile of 1 files finished. 0 succeeded, 1 failed." >&2
  exit 1
fi
mkdir -p "$out" && : > "$out/$base.pex"
echo "Batch compile of 1 files finished. 1 succeeded, 0 failed."
`,
  )

  const recorder = path.join(work, 'editor.mjs')
  touch(
    recorder,
    `import { appendFileSync } from 'node:fs'
appendFileSync(${JSON.stringify(path.join(work, 'editor.log'))}, JSON.stringify(process.argv.slice(2)) + '\\n')
`,
  )

  return {
    groups: [
      {
        name: 'My Mod',
        scripts: scripts.map((s) => ({
          name: `${s}.psc`,
          path: path.join(source, `${s}.psc`),
        })),
      },
    ],
    editor: {
      type: 'custom',
      // Notepad++ takes the same arguments
      command: `"${process.execPath}" "${recorder}" -n{line} -c{column} "{file}"`,
    },
  }
}

export default async ({ win, shot, pause, fixture }) => {
  const log = path.join(fixture.work, 'editor.log')

  const caption = (text) =>
    win.evaluate((t) => {
      let el = document.getElementById('demo-caption')
      if (!el) {
        el = document.createElement('div')
        el.id = 'demo-caption'
        el.style.cssText =
          'position:fixed;left:50%;bottom:90px;transform:translateX(-50%);z-index:99999;padding:10px 16px;border-radius:10px;background:#2563eb;color:white;font:500 14px system-ui;box-shadow:0 6px 20px rgba(0,0,0,.4);transition:opacity .3s;white-space:nowrap'
        document.body.appendChild(el)
      }
      el.textContent = t
      el.style.opacity = t ? '1' : '0'
    }, text)

  // what the editor command received last, as the caption shows it
  const lastOpened = async () => {
    for (let i = 0; i < 40; i++) {
      if (fs.existsSync(log)) {
        const lines = fs.readFileSync(log, 'utf8').trim().split('\n')
        const [l, c, file] = JSON.parse(lines.at(-1))

        return `✏️ Éditeur : ${path.basename(file)} ouvert ligne ${l.slice(2)}, colonne ${c.slice(2)}`
      }
      await win.waitForTimeout(100)
    }

    throw new Error('the editor command was not run')
  }

  await pause()
  await win.getByRole('button', { name: 'Groupe' }).click()
  await pause(500)
  await win.getByRole('menuitem', { name: 'My Mod' }).click()
  await pause()
  await win.getByRole('button', { name: 'Lancer' }).click()
  await win.waitForTimeout(2000)
  await pause()

  await win.getByText('Logs').first().click()
  await pause()
  await win.getByRole('switch', { name: 'Erreurs uniquement' }).click()
  await pause()

  const first = win.getByRole('button', { name: /MyModMCM\.psc\(42,8\)/ })
  await first.hover()
  await pause(1200)
  await shot('1-logs-links')
  await first.click()
  await caption(await lastOpened())
  await pause(2500)
  await shot('2-opened-in-editor')

  fs.rmSync(log)
  await caption('')
  const second = win.getByRole('button', { name: /MyModMCM\.psc\(57,21\)/ })
  await second.hover()
  await pause()
  await second.click()
  await caption(await lastOpened())
  await pause(2500)
  await caption('')

  await win.keyboard.press('Escape')
  await pause()
  await win.locator('a').filter({ hasText: 'Paramètres' }).first().click()
  await pause()
  const editor = win.locator('#settings-editor')
  await win
    .locator('#settings-editor-command')
    .evaluate((el) => el.scrollIntoView({ block: 'end' }))
  await pause()
  await shot('3-settings-custom')
  await editor.click()
  await pause()
  await shot('4-settings-editors')
  await win.getByRole('option', { name: 'Visual Studio Code' }).click()
  await pause(1500)
  await shot('5-settings-vscode')
}
