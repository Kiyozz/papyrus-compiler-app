/*
 * 2022-2026 Kiyozz.
 */

import type { PartialDeep } from 'type-fest'
import type {
  TelemetryEvent,
  TelemetryEventProperties,
} from '../telemetry-event'
import type { CompilationResult, CompileOptions } from './compilation-result'
import type { Diagnostic, ExtractResult } from './diagnostic'
import type { Config } from './config'
import type { SourceLocation } from '../editor'
import type { DialogType } from './dialog'
import type { LogLevel } from '../log-level'
import type { Disposable } from './disposable'
import type { Platform } from './platform'
import type { Script } from './script'
import type { WindowState } from './window-state'

export interface Bridge {
  telemetry: {
    send: <T extends TelemetryEvent>(
      event: T,
      args: TelemetryEventProperties[T],
    ) => Promise<void>
    setActive: (active: boolean) => Promise<void>
  }

  getVersion: () => Promise<string>

  changelog: {
    on: (fn: (args: unknown) => unknown) => void
    off: (fn: (args: unknown) => unknown) => void
  }

  error: (error: Error) => Promise<void>

  online: (online: boolean) => void

  clipboard: {
    copy: (text: string) => Promise<void>
  }

  log: {
    write: (level: LogLevel, scope: string, message: string) => Promise<void>
  }

  config: {
    update: (
      partialConfig: PartialDeep<Config>,
      override?: boolean,
    ) => Promise<Config>
    get: () => Promise<Config>
    onReset: (cb: () => void) => Disposable
    diagnose: () => Promise<Diagnostic>
    /** true when no settings file existed when the app started */
    firstLaunch: () => Promise<boolean>
  }

  ck: {
    /** extracts the given source archives, in the order they are given */
    extract: (archives: string[]) => Promise<ExtractResult[]>
  }

  isProduction: () => Promise<boolean>

  compilation: {
    start: (
      script: string,
      onFinish: (result: CompilationResult) => void,
      options?: CompileOptions,
    ) => Promise<void>
    /** watch mode: reports each save of `scripts`, an empty list stops it */
    watch: (scripts: string[]) => Promise<void>
    onScriptSaved: (cb: (script: string) => void) => Disposable
  }

  dialog: {
    /** `defaultPath`: where the picker opens, Windows reuses its last folder otherwise */
    select: (type: DialogType, defaultPath?: string) => Promise<string | null>
  }

  shell: {
    openExternal: (href: string) => Promise<void>
    showInFolder: (target: string) => Promise<boolean>
    openInEditor: (location: SourceLocation, base?: string) => Promise<boolean>
  }

  recentFiles: {
    get: () => Promise<Script[]>
    set: (scripts: Script[]) => Promise<Script[]>
    clear: () => Promise<void>
    remove: (script: Script) => Promise<Script[]>

    select: {
      onAll: (cb: () => void) => Disposable
      onNone: (cb: () => void) => Disposable
      onInvertSelection: (cb: () => void) => Disposable
      onClear: (cb: () => void) => Disposable
    }

    dialog: {
      open: () => void
      close: () => void
    }
  }

  titlebar: {
    openMenu: (args: { x: number; y: number }) => Promise<void>
  }

  os: {
    platform: () => Promise<Platform>
  }

  window: {
    close: () => Promise<void>
    minimize: () => Promise<void>
    maximize: () => Promise<void>
    restore: () => Promise<void>
    onStateChange: (cb: (state: WindowState) => void) => Disposable
  }
}
