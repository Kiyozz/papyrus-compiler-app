/*
 * 2022-2026 Kiyozz.
 */

import is from '@sindresorhus/is'
import { FolderIcon, SearchIcon, Trash2Icon } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import type { ChangeEvent, KeyboardEvent, SubmitEvent } from 'react'

import { Button } from '@renderer/components/ui/button.tsx'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@renderer/components/ui/dialog.tsx'
import { Input } from '@renderer/components/ui/input.tsx'
import { Label } from '@renderer/components/ui/label.tsx'
import { bridge } from '@renderer/bridge.ts'
import { useApp } from '@renderer/hooks/use-app.tsx'
import { Logger } from '@renderer/lib/logger.ts'
import { ScrollArea } from '@renderer/components/ui/scroll-area.tsx'
import { useDrop, useSetDrop } from '@renderer/hooks/use-drop.tsx'
import { useTelemetry } from '@renderer/hooks/use-telemetry.tsx'
import { Group } from '@renderer/types/index.ts'
import { pscFilesToScript } from '@renderer/utils/scripts/psc-files-to-script.ts'
import { uniqScripts } from '@renderer/utils/scripts/uniq-scripts.ts'
import { TelemetryEvent } from '#common/telemetry-event.ts'
import type { Script } from '#common/types/script.ts'
import { Trans, useLingui } from '@lingui/react/macro'

const logger = new Logger('DialogGroup')

interface DialogGroupProps {
  onGroupAdd: (group: Group) => void
  onGroupEdit: (lastGroupName: string, group: Group) => void
  onClose: () => void
  group?: Group
  open: boolean
}

function DialogGroup({
  onGroupAdd,
  onGroupEdit,
  open: isOpen,
  onClose,
  group,
}: DialogGroupProps) {
  const { t } = useLingui()
  const [name, setName] = useState('')
  const [scripts, setScripts] = useState<Script[]>([])
  const [output, setOutput] = useState('')
  const { config } = useApp()
  const [isEdit, setEdit] = useState(false)
  const { send } = useTelemetry()
  const { drop, isFileDialogActive } = useDrop()
  const isValid = is.nonEmptyStringAndNotWhitespace(name)

  const onSubmitGroup = (evt?: SubmitEvent) => {
    evt?.preventDefault()

    if (!isValid) {
      return
    }

    if (isEdit && group) {
      onGroupEdit(group.name, new Group(name.trim(), scripts, output))

      return
    }

    onGroupAdd(new Group(name.trim(), scripts, output))
  }

  const onDialogKeyDown = (evt: KeyboardEvent) => {
    if (evt.key === 'Enter' && isValid) {
      send(TelemetryEvent.groupCloseWithEnter, {})
      onSubmitGroup()
    }
  }

  useEffect(() => {
    if (isOpen) {
      if (!group) {
        setName('')
        setScripts([])
        setOutput('')
        setEdit(false)

        return
      }

      setName(group.name)
      setScripts(group.scripts)
      setOutput(group.output)
      setEdit(true)
    }
  }, [isOpen, group])

  const onClickRemoveScriptFromGroup = (script: Script) => {
    return () => {
      setScripts((s) =>
        s.filter((scriptFromList) => scriptFromList.name !== script.name),
      )
    }
  }

  const onChangeName = (evt: ChangeEvent<HTMLInputElement>) => {
    const value = evt.currentTarget.value

    if (is.string(value)) {
      setName(value)
    }
  }

  const onClickSelectOutput = async () => {
    try {
      // the picker opens on the folder of the group, then on the one of the
      // settings, then on the game folder: Windows otherwise reopens its last
      // folder, which can be out of reach under MO2
      const folder = await bridge.dialog.select(
        'folder',
        [output, config.compilation.output, config.game.path]
          .map((o) => o.trim())
          .find((o) => o !== ''),
      )

      if (folder !== null) {
        setOutput(folder)
      }
    } catch (err) {
      logger.error(err)
    }
  }

  const onDrop = useCallback(
    (pscFiles: File[]) => {
      const pscScripts = pscFilesToScript(pscFiles)

      send(TelemetryEvent.groupDropScripts, { scripts: pscScripts.length })
      setScripts((s) => uniqScripts([...s, ...pscScripts]))
    },
    [send],
  )

  useSetDrop(onDrop)

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent
        className="flex flex-col px-0"
        aria-describedby={undefined}
      >
        {/* the form owns the popup's height budget so the script list is the
            only part that scrolls: h-full resolved against nothing here, which
            let the form grow past the popup's max height and pushed the footer
            out of the rounded box */}
        <form
          className="flex min-h-0 flex-1 flex-col gap-4"
          onSubmit={onSubmitGroup}
          onKeyDown={onDialogKeyDown}
        >
          <DialogHeader className="px-6">
            <DialogTitle>Group</DialogTitle>
          </DialogHeader>

          <div className="px-6">
            <Input
              id="group-name"
              name="group-name"
              onChange={onChangeName}
              placeholder={t`Nom`}
              value={name}
              className="no-drag"
            />
          </div>

          <div className="flex flex-col gap-2 px-6">
            <Label htmlFor="group-output">
              <Trans>Dossier de sortie</Trans>
            </Label>
            <div className="relative">
              <Input
                id="group-output"
                name="group-output"
                className="no-drag pl-10 text-xs"
                placeholder={t`Dossier de sortie des paramètres`}
                value={output}
                onChange={(evt) => setOutput(evt.currentTarget.value)}
              />
              <Button
                variant="ghost"
                size="icon"
                aria-label={t`Sélectionner un dossier`}
                className="-translate-y-1/2 absolute top-1/2 left-0 rounded-r-none"
                onClick={() => void onClickSelectOutput()}
              >
                <FolderIcon className="size-4" />
              </Button>
            </div>
            <p className="text-muted-foreground text-xs">
              <Trans>
                Les scripts chargés depuis ce groupe y seront compilés. Laissez
                vide pour utiliser le dossier de sortie des paramètres.
              </Trans>
            </p>
          </div>

          {scripts.length > 0 ? (
            <ScrollArea className="w-full min-h-0 flex-1">
              <div className="px-6">
                <ul className="divide-y divide-accent rounded-xl border">
                  {scripts.map((script) => (
                    <li
                      key={script.name}
                      className="flex items-center gap-2 px-2 py-1 first:rounded-t-xl last:rounded-b-xl hover:bg-accent/75"
                    >
                      <span className="grow text-sm">{script.name}</span>
                      <Button
                        variant="destructive"
                        size="icon-sm"
                        aria-label={t`Retirer`}
                        onClick={onClickRemoveScriptFromGroup(script)}
                        className="size-6"
                      >
                        <Trash2Icon className="size-3.5" />
                      </Button>
                    </li>
                  ))}
                </ul>
              </div>
            </ScrollArea>
          ) : (
            <div className="flex grow items-center justify-center">
              <Trans>Glisser-déposer vos scripts ici</Trans>
            </div>
          )}

          <DialogFooter className="px-6">
            <Button
              aria-disabled={isFileDialogActive}
              className="mr-auto"
              disabled={isFileDialogActive}
              onClick={drop}
              variant="outline"
              size="icon"
            >
              <SearchIcon />
            </Button>
            <Button variant="outline" onClick={onClose}>
              <Trans>Annuler</Trans>
            </Button>
            <Button aria-disabled={!isValid} disabled={!isValid} type="submit">
              {isEdit ? <Trans>Modifier</Trans> : <Trans>Créer</Trans>}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export default DialogGroup
