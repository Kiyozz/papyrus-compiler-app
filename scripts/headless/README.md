# Headless screenshots

Runs the built app under Xvfb with Playwright, against a fake Skyrim SE folder
and a fake compiler that writes empty `.pex` files. Made for cloud sessions,
to attach screenshots to pull requests.

```sh
scripts/headless/setup.sh   # pnpm install, Electron binary, build
xvfb-run -a -s "-screen 0 1280x800x24" \
  node scripts/headless/screenshots.mjs scripts/headless/steps/group-output.mjs
```

Screenshots land in `var/screenshots` (or the folder given as second argument).

A steps module default-exports `async ({ win, shot, fixture }) => {}` and can
export `config(fixture)`, merged into the settings before launch: create the
scripts it needs with `fixture.touch(path)`. See `steps/group-output.mjs`.

Notes:

- The pnpm of the cloud image is a placeholder that fails with
  `Syntax error: ")" unexpected`, which also breaks the git hooks. `setup.sh`
  puts a corepack wrapper in `~/.local/bin`.
- Run `setup.sh` again after a change: the screenshots use `dist`.
- `--ignore-certificate-errors` is passed because the session proxy re-signs
  TLS. Without it the update check fails, and its error dialog blocks the
  main process, so every Playwright call hangs.
- The window is 1100x720, the theme dark and the locale French. Change them in
  the steps' `config`.
