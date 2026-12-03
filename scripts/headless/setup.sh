#!/usr/bin/env bash
# Prepares a Linux cloud session to run PCA headless: dependencies, the
# Electron binary and a build. Run from anywhere, it works in the repo root.
set -euo pipefail

cd "$(dirname "$0")/../.."

# the pnpm of the cloud image is a placeholder whose binary was never
# installed: a wrapper ahead in PATH runs the pinned version through corepack,
# for this script and for the lefthook git hooks
if ! pnpm -v >/dev/null 2>&1; then
  mkdir -p "$HOME/.local/bin"
  printf '#!/bin/sh\nexec corepack pnpm@12.1.0 "$@"\n' >"$HOME/.local/bin/pnpm"
  chmod +x "$HOME/.local/bin/pnpm"
  export PATH="$HOME/.local/bin:$PATH"
fi

pnpm install --frozen-lockfile

# pnpm skips the electron postinstall (it is not in allowBuilds): fetch the
# binary ourselves. The first try can fail on a cold cache, hence the retry.
if [ ! -x node_modules/electron/dist/electron ]; then
  node node_modules/electron/install.js || node node_modules/electron/install.js
fi

command -v Xvfb >/dev/null || {
  echo "Xvfb is missing: apt-get install -y xvfb" >&2
  exit 1
}

pnpm lingui:compile:main
npx electron-tsdown build
