/*
 * 2026 Kiyozz.
 */

// Runs the built app headless and takes screenshots, for pull requests made
// from a cloud session. See README.md next to this file.
//
//   xvfb-run -a -s "-screen 0 1280x800x24" node scripts/headless/screenshots.mjs [--video] <steps.mjs> [out-dir]
//
// The steps module default-exports `async ({ win, shot, pause, fixture }) => {}`.
// With --video, the run is also recorded and saved as demo.mp4 and demo.gif.

import { execSync } from 'node:child_process'
import fs from 'node:fs'
import { createRequire } from 'node:module'
import os from 'node:os'
import path from 'node:path'
import process from 'node:process'
import { pathToFileURL } from 'node:url'

const root = path.resolve(import.meta.dirname, '../..')
const args = process.argv.slice(2)
const video = args.includes('--video')
const [stepsPath, outDir = path.join(root, 'var/screenshots')] = args.filter(
  (a) => a !== '--video',
)
const size = { width: 1100, height: 720 }

if (!stepsPath) {
  console.error('usage: screenshots.mjs [--video] <steps.mjs> [out-dir]')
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
  ...(video ? { recordVideo: { dir: path.join(work, 'video'), size } } : {}),
})
const launchedAt = Date.now()
const win = await app.firstWindow()

await win.setViewportSize(size)
await win.waitForLoadState('domcontentloaded')
await win.waitForTimeout(3000)

if (video) {
  // a headless recording has no pointer: draw one that follows the mouse and
  // pulses on click, so the viewer sees what is clicked
  await win.evaluate(() => {
    const dot = document.createElement('div')
    dot.style.cssText =
      'position:fixed;z-index:2147483647;width:18px;height:18px;margin:-9px 0 0 -9px;border-radius:50%;background:rgba(255,255,255,.35);border:2px solid #fff;box-shadow:0 0 6px #000;pointer-events:none;transition:transform .12s;left:-50px;top:-50px'
    document.documentElement.append(dot)
    addEventListener(
      'mousemove',
      (e) => {
        dot.style.left = `${e.clientX}px`
        dot.style.top = `${e.clientY}px`
      },
      true,
    )
    addEventListener(
      'mousedown',
      () => (dot.style.transform = 'scale(.6)'),
      true,
    )
    addEventListener('mouseup', () => (dot.style.transform = ''), true)
  })
}

// the recording starts with the app loading: it is cut from the video
const startOffset = (Date.now() - launchedAt) / 1000

/** a beat for the viewer of the video, a short wait otherwise */
const pause = (ms = 800) => win.waitForTimeout(video ? ms : 100)

const shot = async (name) => {
  await win.waitForTimeout(600)
  await win.screenshot({ path: path.join(outDir, `${name}.png`) })
}

try {
  await steps.default({ win, shot, pause, fixture })
} catch (e) {
  console.error(e)
  await shot('error')
  process.exitCode = 1
} finally {
  await app.close()

  if (video) {
    // the webm is only complete once the app is closed
    const webm = await win.video().path()
    const mp4 = path.join(outDir, 'demo.mp4')
    const gif = path.join(outDir, 'demo.gif')
    const ffmpeg = (cmd) => execSync(`ffmpeg -y -loglevel error ${cmd}`)

    // mp4 for GitHub (drag it into a PR), gif where a video does not play
    ffmpeg(
      `-ss ${startOffset} -i "${webm}" -c:v libx264 -pix_fmt yuv420p -movflags +faststart -crf 23 "${mp4}"`,
    )
    ffmpeg(
      `-ss ${startOffset} -i "${webm}" -vf "fps=12,scale=880:-1:flags=lanczos,split[a][b];[a]palettegen=stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=5" "${gif}"`,
    )
    console.log('video in', mp4, 'and', gif)
  }

  fs.rmSync(work, { recursive: true, force: true })
}

console.log('screenshots in', outDir)
