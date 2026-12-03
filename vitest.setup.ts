import { vi } from 'vitest'
import process from 'node:process'

// the real logger writes through electron-log, which needs a running electron
vi.mock('./src/main/logger.ts', () => {
  const noop = () => {}

  class Logger {
    debug = noop
    info = noop
    warn = noop
    error = noop
    log = noop
  }

  return { Logger, applyLogLevel: noop }
})

// electron-util reads the electron module at import, outside electron it throws
vi.mock('electron-util', () => ({
  is: {
    windows: process.platform === 'win32',
    macos: process.platform === 'darwin',
    linux: process.platform === 'linux',
  },
}))
