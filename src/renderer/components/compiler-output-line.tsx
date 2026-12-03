/*
 * 2026 Kiyozz.
 */

import { useLingui } from '@lingui/react/macro'
import { parseCompilerMessage } from '#common/compiler-output.ts'
import { useOpenInEditor } from '@renderer/hooks/use-open-in-editor.ts'

const lineClassName =
  'block select-text wrap-break-word text-balance font-mono text-xs leading-6'

/**
 * A line of the compiler output. A message that points to a script, like
 * `MyQuest.psc(42,8): variable foo is undefined`, opens it in the editor at
 * that position.
 */
export function CompilerOutputLine({
  line,
  base,
}: {
  line: string
  /** the folder of the compiled script, a relative path is resolved from it */
  base: string
}) {
  const { t } = useLingui()
  const openInEditor = useOpenInEditor()
  const message = parseCompilerMessage(line)

  if (message === null) {
    return <span className={lineClassName}>{line}</span>
  }

  const { location, message: text, ...source } = message

  return (
    <span className={lineClassName}>
      <button
        type="button"
        className="cursor-pointer select-text text-left text-sky-300 underline decoration-sky-300/40 underline-offset-2 hover:text-sky-200 hover:decoration-sky-200 focus-visible:outline-2 focus-visible:outline-sky-300 focus-visible:outline-offset-2 rounded-xs"
        title={t`Ouvrir dans l'éditeur, ligne ${source.line}, colonne ${source.column}`}
        onClick={() => void openInEditor(source, base)}
      >
        {location}
      </button>
      : {text}
    </span>
  )
}
