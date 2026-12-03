/*
 * 2022-2026 Kiyozz.
 */

import type { PartialDeep } from 'type-fest'
import type { LogLevel } from '../log-level'
import type {
  TelemetryEvent,
  TelemetryEventProperties,
} from '../telemetry-event'
import type { CompilationResult, CompileOptions } from './compilation-result'
import type { Diagnostic, ExtractResult } from './diagnostic'
import type { Config } from './config'
import type { SourceLocation } from '../editor'
import type { DialogType } from './dialog'
import type { Platform } from './platform'
import type { Script } from './script'
import type { WindowState } from './window-state'

export interface MainAPI {
  telemetry: {
    send<T extends TelemetryEvent>(
      event: T,
      args: TelemetryEventProperties[T],
    ): Promise<void>
    setActive(active: boolean): Promise<void>
  }
  getVersion(): Promise<string>
  error(err: { name: string; message: string; stack?: string }): Promise<void>
  online(online: boolean): Promise<void>
  clipboard: {
    copy(text: string): Promise<void>
  }
  log: {
    write(level: LogLevel, scope: string, message: string): Promise<void>
  }
  config: {
    update(
      partialConfig: PartialDeep<Config>,
      override?: boolean,
    ): Promise<Config>
    get(): Promise<Config>
    diagnose(): Promise<Diagnostic>
    /** true when no settings file existed when the app started */
    firstLaunch(): Promise<boolean>
  }
  ck: {
    /** extracts the given source archives, in the order they are given */
    extract(archives: string[]): Promise<ExtractResult[]>
  }
  isProduction(): Promise<boolean>
  compilation: {
    start(
      script: string,
      onFinish: (result: CompilationResult) => void,
      options?: CompileOptions,
    ): Promise<void>
    /** watch mode: reports each save of `scripts`, an empty list stops it */
    watch(scripts: string[]): Promise<void>
  }
  dialog: {
    select(type: DialogType, defaultPath?: string): Promise<string | null>
  }
  recentFiles: {
    get(): Promise<Script[]>
    set(scripts: Script[]): Promise<Script[]>
    clear(): Promise<void>
    remove(script: Script): Promise<Script[]>
    dialog: {
      open(): Promise<void>
      close(): Promise<void>
    }
  }
  shell: {
    openExternal(href: string): Promise<void>
    /** opens the folder of `target`, `target` highlighted when it still exists */
    showInFolder(target: string): Promise<boolean>
    /**
     * opens a script at a position of the compiler output, in the editor of
     * the settings. `base` resolves a relative path: the folder of the script
     */
    openInEditor(location: SourceLocation, base?: string): Promise<boolean>
  }
  titlebar: {
    openMenu(args: { x: number; y: number }): Promise<void>
  }
  os: {
    platform(): Promise<Platform>
  }
  window: {
    close(): Promise<void>
    minimize(): Promise<void>
    maximize(): Promise<void>
    restore(): Promise<void>
  }
}

export interface RendererAPI {
  changelog: {
    onUpdate(info: unknown): Promise<void>
  }
  config: {
    onReset(): Promise<void>
  }
  compilation: {
    /** a watched script was saved */
    onScriptSaved(script: string): Promise<void>
  }
  recentFiles: {
    selectAll(): Promise<void>
    selectNone(): Promise<void>
    invertSelection(): Promise<void>
    onClear(): Promise<void>
  }
  window: {
    onStateChange(state: WindowState): Promise<void>
  }
}
