/*
 * 2026 Kiyozz.
 */

import { useLingui } from '@lingui/react/macro'
import { useCallback } from 'react'
import { toast } from 'sonner'
import { TelemetryEvent } from '#common/telemetry-event.ts'
import type { SourceLocation } from '#common/editor.ts'
import { bridge } from '../bridge'
import { useApp } from './use-app'
import { useTelemetry } from './use-telemetry'

/**
 * Opens a script at a position of the compiler output, in the editor of the
 * settings. `base` resolves a relative path: the folder of the compiled script.
 */
export function useOpenInEditor(): (
  location: SourceLocation,
  base?: string,
) => Promise<void> {
  const { t } = useLingui()
  const { send } = useTelemetry()
  const {
    config: { editor },
  } = useApp()

  return useCallback(
    async (location: SourceLocation, base?: string) => {
      send(TelemetryEvent.compilationOpenInEditor, { editor: editor.type })

      const opened = await bridge.shell.openInEditor(location, base)

      if (!opened) {
        toast.error(t`Impossible d'ouvrir le script dans l'éditeur`, {
          description: t`Vérifiez l'éditeur choisi dans les paramètres.`,
        })
      }
    },
    [editor.type, send, t],
  )
}
