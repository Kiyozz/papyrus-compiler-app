/*
 * 2026 Kiyozz.
 */

// Runs the built app headless and takes screenshots, for pull requests made
// from a cloud session. See README.md next to this file.
//
//   xvfb-run -a -s "-screen 0 1280x800x24" node scripts/headless/screenshots.mjs <steps.mjs> [out-dir]
//
// The steps module default-exports `async ({ win, shot, fixture }) => {}`.

import { execSync } from 'node:child_process'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import os from 'node:os'
import path from 'node:path'
import process from 'node:process'
import { pathToFileURL } from 'node:url'

const root = path.resolve(import.meta.dirname, '../..')
const [stepsPath, outDir = path.join(root, 'var/screenshots')] =
  process.argv.slice(2)

if (!stepsPath) {
  console.error('usage: screenshots.mjs <steps.mjs> [out-dir]')
  process.exit(1)
}

// Playwright and its Chromium come with the cloud image, installed globally
const globalRoot = execSync('npm root -g').toString().trim()
const { _electron } = createRequire(path.join(globalRoot, 'noop.js'))(
  'playwright',
)

const work = fs.mkdtempSync(path.join(os.tmpdir(), 'pca-headless-'))
const appDir = path.join(work, 'app')
const home = path.join(work, 'home')
const game = path.join(work, 'Skyrim Special Edition')
const mods = path.join(work, 'Mods')

// the packaged layout: main and renderer side by side, as electron-builder does
fs.cpSync(path.join(root, 'dist/main'), appDir, { recursive: true })
fs.cpSync(path.join(root, 'dist/renderer'), appDir, { recursive: true })
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json')))
fs.writeFileSync(
  path.join(appDir, 'package.json'),
  JSON.stringify({
    name: 'pca',
    version: pkg.version,
    main: 'main.js',
    type: 'module',
    publicVersion: pkg.publicVersion,
  }),
)

const touch = (file, content = '') => {
  fs.mkdirSync(path.dirname(file), { recursive: true })
  fs.writeFileSync(file, content)
}

// a game folder the diagnostic accepts
for (const f of [
  'SkyrimSE.exe',
  'skse64_loader.exe',
  'Papyrus Compiler/TESV_Papyrus_Flags.flg',
  'Data/Source/Scripts/Actor.psc',
  'Data/Source/Scripts/SKSE.psc',
  'Data/Scripts/Source/SKSE.psc',
]) {
  touch(path.join(game, f))
}

// a fake compiler: writes an empty pex where -o points and reports a success
const compilerPath = path.join(game, 'Papyrus Compiler/PapyrusCompiler.exe')
touch(
  compilerPath,
  `#!/bin/sh
name="$1"; out=""
for a in "$@"; do case "$a" in -o=*) out="\${a#-o=}";; esac; done
base="\${name%.psc}"
mkdir -p "$out" && : > "$out/$base.pex"
echo "Batch compile of 1 files finished. 1 succeeded, 0 failed."
`,
)
fs.chmodSync(compilerPath, 0o755)

const fixture = { work, game, mods, home }
const steps = await import(pathToFileURL(path.resolve(stepsPath)).href)
const config = {
  game: { path: game, type: 'Skyrim SE' },
  compilation: {
    concurrentScripts: 15,
    compilerPath,
    flag: 'TESV_Papyrus_Flags.flg',
    output: '',
    anonymize: false,
  },
  mo2: { use: false },
  groups: [],
  telemetry: { active: false, asked: true },
  setup: { done: true },
  theme: 'dark',
  locale: 'fr',
  logLevel: 'info',
  __internal__: { migrations: { version: pkg.version } },
  // the steps can add groups, scripts (create them with fixture.touch)...
  ...steps.config?.({ ...fixture, touch }),
}
touch(path.join(home, '.config/pca/config.json'), JSON.stringify(config))

fs.mkdirSync(outDir, { recursive: true })

const app = await _electron.launch({
  executablePath: path.join(root, 'node_modules/electron/dist/electron'),
  // the session proxy re-signs TLS: without this, the update check fails and
  // its error dialog blocks the main process
  args: ['--no-sandbox', '--ignore-certificate-errors', appDir],
  env: {
    ...process.env,
    HOME: home,
    XDG_CONFIG_HOME: path.join(home, '.config'),
    ELECTRON_IS_DEV: '0',
  },
})
const win = await app.firstWindow()

await win.setViewportSize({ width: 1100, height: 720 })
await win.waitForLoadState('domcontentloaded')
await win.waitForTimeout(3000)

const shot = async (name) => {
  await win.waitForTimeout(600)
  await win.screenshot({ path: path.join(outDir, `${name}.png`) })
}

try {
  await steps.default({ win, shot, fixture })
} catch (e) {
  console.error(e)
  await shot('error')
  process.exitCode = 1
} finally {
  await app.close()
  fs.rmSync(work, { recursive: true, force: true })
}

console.log('screenshots in', outDir)
