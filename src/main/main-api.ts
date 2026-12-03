/*
 * 2026 Kiyozz.
 */

import { inject } from '#main/inject.ts'
import type { MainAPI } from '#common/types/api.ts'
import { TelemetryHandler } from '#event-handlers/telemetry.handler.ts'
import { TelemetryActiveHandler } from '#event-handlers/telemetry-active.handler.ts'
import { GetVersionHandler } from '#event-handlers/get-version.handler.ts'
import { InAppErrorHandler } from '#event-handlers/in-app-error.handler.ts'
import { ClipboardCopyHandler } from '#event-handlers/clipboard-copy.handler.ts'
import { ConfigGetHandler } from '#event-handlers/config-get.handler.ts'
import { ConfigUpdateHandler } from '#event-handlers/config-update.handler.ts'
import { ConfigDiagnoseHandler } from '#event-handlers/config-diagnose.handler.ts'
import { CkExtractHandler } from '#event-handlers/ck-extract.handler.ts'
import { IsProductionHandler } from '#event-handlers/is-production.handler.ts'
import { ScriptCompileEvent } from '#event-handlers/script-compile.event.ts'
import { DialogHandler } from '#event-handlers/dialog.handler.ts'
import { RecentFilesGetHandler } from '#event-handlers/recent-files-get.handler.ts'
import { RecentFilesSetHandler } from '#event-handlers/recent-files-set.handler.ts'
import { RecentFilesClearHandler } from '#event-handlers/recent-files-clear.handler.ts'
import { RecentFilesRemoveHandler } from '#event-handlers/recent-files-remove.handler.ts'
import { shell } from 'electron'
import { MainBrowserWindow } from '#main/main-browser-window.ts'
import { Logger } from '#main/logger.ts'
import * as path from '#main/path/path.ts'
import { Platform } from '#main/platform.ts'
import { Telemetry } from '#main/telemetry/telemetry.ts'
import { MainMenu } from '#main/main-menu.ts'
import { ContextMenu } from '#main/context-menu.ts'
import { SettingsStore } from '#main/store/settings/store.ts'
import { RpcChannel } from '#main/rpc-channel.ts'
import { ScriptWatcher } from '#main/compilation/watcher.ts'
import { Editor } from '#main/editor/editor.ts'

@inject()
export class MainApi {
  mainApi: MainAPI

  readonly #logger = new Logger('MainApi')
  readonly #rendererLoggers = new Map<string, Logger>()
  readonly #mainMenu: MainMenu
  readonly #win: MainBrowserWindow
  readonly #contextMenu: ContextMenu

  constructor(
    win: MainBrowserWindow,
    platform: Platform,
    telemetry: Telemetry,
    mainMenu: MainMenu,
    contextMenu: ContextMenu,
    settingsStore: SettingsStore,
    telemetryHandler: TelemetryHandler,
    telemetryActiveHandler: TelemetryActiveHandler,
    clipboardCopyHandler: ClipboardCopyHandler,
    configGetHandler: ConfigGetHandler,
    configUpdateHandler: ConfigUpdateHandler,
    configDiagnoseHandler: ConfigDiagnoseHandler,
    ckExtractHandler: CkExtractHandler,
    scriptCompileEvent: ScriptCompileEvent,
    recentFilesGetHandler: RecentFilesGetHandler,
    recentFilesSetHandler: RecentFilesSetHandler,
    recentFilesClearHandler: RecentFilesClearHandler,
    recentFilesRemoveHandler: RecentFilesRemoveHandler,
    rpc: RpcChannel,
    editor: Editor,
  ) {
    this.#win = win
    this.#mainMenu = mainMenu
    this.#contextMenu = contextMenu

    const rendererApi = rpc.getAPI()
    const scriptWatcher = new ScriptWatcher(
      (script) => void rendererApi.compilation.onScriptSaved(script),
    )

    win.on('closed', () => scriptWatcher.close())

    this.mainApi = {
      telemetry: {
        send: (event, args) =>
          telemetryHandler.listen({
            name: event,
            properties: args,
          }),
        setActive: async (active) => {
          telemetryActiveHandler.listen(active)
        },
      },
      getVersion: () => new GetVersionHandler().listen(),
      error: async (err) => {
        await new InAppErrorHandler(telemetry).listen(
          Object.assign(new Error(err.message), { stack: err.stack }),
        )
      },
      online: async (online) => {
        this.#logger.info(
          'network status changes.',
          `Internet is ${online ? 'online' : 'offline'}`,
        )
        telemetry.online = online
      },
      clipboard: {
        copy: (text) => clipboardCopyHandler.listen({ text }),
      },
      log: {
        write: async (level, scope, message) => {
          this.#rendererLogger(scope)[level](message)
        },
      },
      config: {
        get: () => configGetHandler.listen(),
        update: (partialConfig, override) => {
          return configUpdateHandler.listen({
            config: partialConfig,
            override,
          })
        },
        diagnose: () => configDiagnoseHandler.listen(),
        firstLaunch: () => Promise.resolve(settingsStore.firstLaunch),
      },
      ck: {
        extract: (archives) => ckExtractHandler.listen(archives),
      },
      isProduction: () => Promise.resolve(new IsProductionHandler().listen()),
      compilation: {
        start: async (script, onFinish, options) => {
          const result = await scriptCompileEvent.run(script, options)
          onFinish(result)
        },
        watch: (scripts) => scriptWatcher.set(scripts),
      },
      dialog: {
        select: (type, defaultPath) =>
          new DialogHandler().listen({ type, defaultPath }),
      },
      recentFiles: {
        get: () => recentFilesGetHandler.listen(),
        set: (scripts) => recentFilesSetHandler.listen(scripts),
        clear: () => {
          return recentFilesClearHandler.listen()
        },
        remove: (script) => recentFilesRemoveHandler.listen(script),
        dialog: {
          open: async () => {
            this.#contextMenu.openRecentFilesMenu?.()
          },
          close: async () => {
            this.#contextMenu.closeRecentFilesMenu?.()
          },
        },
      },
      shell: {
        openExternal: (href) => shell.openExternal(href),
        openInEditor: (location, base) => editor.open(location, base),
        showInFolder: async (target) => {
          this.#logger.debug('showing in the folder', target)

          if (path.exists(target)) {
            // Electron reports nothing when the shell fails to select the
            // file: a window that never opens leaves no trace but this line
            this.#logger.debug('highlighting the file in its folder', target)

            try {
              shell.showItemInFolder(target)
            } catch (e) {
              this.#logger.error(
                'cannot show the file in its folder',
                target,
                e,
              )

              return false
            }

            return true
          }

          // the file can have been moved or removed since it was written, its
          // folder is still what the user asked for
          const folder = path.parentDir(target)

          if (!path.exists(folder)) {
            this.#logger.warn('the folder to show does not exist', folder)

            return false
          }

          this.#logger.debug('the file is gone, opening its folder', folder)

          const error = await shell.openPath(folder)

          if (error !== '') {
            this.#logger.error('cannot open the folder', folder, error)

            return false
          }

          return true
        },
      },
      titlebar: {
        openMenu: async (args) => {
          this.#mainMenu.menu?.popup({
            window: this.#win,
            ...args,
          })
        },
      },
      os: {
        platform: () => {
          return Promise.resolve(platform.current())
        },
      },
      window: {
        close: async () => {
          if (win.closable) {
            win.close()
          }
        },
        minimize: async () => {
          if (win.isMinimizable()) {
            win.minimize()
          }
        },
        maximize: async () => {
          if (win.isMaximizable()) {
            win.maximize()
          }
        },
        restore: async () => {
          win.restore()
        },
      },
    }
  }

  // the renderer has no direct access to electron-log, it goes through here
  #rendererLogger(scope: string): Logger {
    const existing = this.#rendererLoggers.get(scope)

    if (existing !== undefined) {
      return existing
    }

    const logger = new Logger(`Renderer:${scope}`)

    this.#rendererLoggers.set(scope, logger)

    return logger
  }
}
