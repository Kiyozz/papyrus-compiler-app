/*
 * 2022-2026 Kiyozz.
 */

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react'
import { bridge } from '../bridge'
import { Logger } from '../lib/logger'
import { ScriptStatus } from '../enums/script-status.enum'
import { chunk } from '../utils/chunk'
import { scriptEquals, scriptInList } from '../utils/scripts/equals'
import { isRunningScript } from '../utils/scripts/status'
import { useApp } from './use-app'
import type { CompilationLog, ScriptRenderer } from '../types'

const logger = new Logger('Compilation')

interface StartOptions {
  scripts: ScriptRenderer[]
}

interface CompilationContext {
  start: (options: StartOptions) => void
  isRunning: boolean
  scripts: ScriptRenderer[]
  concurrentScripts: number
  logs: CompilationLog[]
  setScripts: (fn: (scripts: ScriptRenderer[]) => ScriptRenderer[]) => void
  clearCompilationLogs: (script?: ScriptRenderer) => void
  /** watch mode: a script of the list is compiled again each time it is saved */
  isWatching: boolean
  setWatching: (watching: boolean) => void
}

const Context = createContext({} as CompilationContext)

function CompilationProvider({ children }: React.PropsWithChildren) {
  const [compilationScripts, setCompilationScripts] = useState<
    ScriptRenderer[]
  >([])
  const [compilationLogs, setCompilationLogs] = useState<CompilationLog[]>([])
  const { config } = useApp()
  const concurrentScripts = useMemo(
    () =>
      config.compilation.concurrentScripts === 0
        ? 1
        : config.compilation.concurrentScripts,
    [config],
  )

  const [isWatching, setWatching] = useState(false)
  /** watched scripts saved and not compiled yet, held while a compilation runs */
  const [savedPaths, setSavedPaths] = useState<string[]>([])

  const isRunning = useMemo(
    () => compilationScripts.some(isRunningScript),
    [compilationScripts],
  )

  const clearCompilationLogs = useCallback((script?: ScriptRenderer) => {
    if (script) {
      setCompilationLogs((logs) => {
        return logs.filter((log) => {
          return !scriptEquals(script)(log.script)
        })
      })
    } else {
      setCompilationLogs([])
    }
  }, [])

  const start = useCallback(
    async ({ scripts }: StartOptions) => {
      logger.debug('starting compilation for', scripts.length, 'scripts')
      setCompilationLogs((logs) => {
        return logs.filter((log) => {
          return !scriptInList(scripts)(log.script)
        })
      })

      const scriptsOfScripts = chunk(scripts, concurrentScripts)

      for (const partialScripts of scriptsOfScripts) {
        setCompilationScripts((cs: ScriptRenderer[]) =>
          cs.map((s: ScriptRenderer) =>
            partialScripts.some((ps) => ps.id === s.id)
              ? { ...s, status: ScriptStatus.running }
              : s,
          ),
        )

        // eslint-disable-next-line no-await-in-loop
        await Promise.all(
          partialScripts.map(async (s: ScriptRenderer) => {
            await bridge.compilation.start(
              s.path,
              (result) => {
                setCompilationScripts((cs: ScriptRenderer[]) =>
                  cs.map((c) =>
                    c.id === s.id
                      ? {
                          ...c,
                          status: result.success
                            ? ScriptStatus.success
                            : ScriptStatus.failed,
                          pexPath: result.pexPath,
                        }
                      : c,
                  ),
                )

                setCompilationLogs((cl) => {
                  return [
                    {
                      script: s,
                      output: result.output,
                      success: result.success,
                      pexPath: result.pexPath,
                    },
                    ...cl,
                  ]
                })
              },
              { output: s.output },
            )
          }),
        )
      }
    },
    [concurrentScripts],
  )

  // a key that only changes with the list, not with the status of a script
  const watchedPaths = isWatching
    ? compilationScripts.map((s) => s.path).join('\n')
    : ''

  useEffect(() => {
    // also sent when off: a reloaded window must not inherit the old watch
    void bridge.compilation.watch(
      watchedPaths === '' ? [] : watchedPaths.split('\n'),
    )
  }, [watchedPaths])

  useEffect(() => {
    if (!isWatching) {
      return
    }

    const disposable = bridge.compilation.onScriptSaved((path) => {
      logger.debug('script saved', path)
      setSavedPaths((paths) =>
        paths.includes(path) ? paths : [...paths, path],
      )
    })

    return () => {
      disposable.dispose()
      setSavedPaths([])
    }
  }, [isWatching])

  useEffect(() => {
    // a save during a compilation waits for it, the chunks of `start` would
    // otherwise run beside it and exceed the concurrent scripts setting
    if (isRunning || savedPaths.length === 0) {
      return
    }

    const saved = compilationScripts.filter((s) => savedPaths.includes(s.path))

    setSavedPaths([])

    if (saved.length > 0) {
      void start({ scripts: saved })
    }
  }, [compilationScripts, isRunning, savedPaths, start])

  return (
    <Context.Provider
      value={{
        start,
        isRunning,
        scripts: compilationScripts,
        logs: compilationLogs,
        setScripts: setCompilationScripts,
        concurrentScripts,
        clearCompilationLogs,
        isWatching,
        setWatching,
      }}
    >
      {children}
    </Context.Provider>
  )
}

export const useCompilation = (): CompilationContext => {
  return useContext(Context)
}

export default CompilationProvider
