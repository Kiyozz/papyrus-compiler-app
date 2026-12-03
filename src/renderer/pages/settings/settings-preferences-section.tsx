/*
 * 2022-2026 Kiyozz.
 */

import { Trans } from '@lingui/react/macro'
import { useFormContext } from 'react-hook-form'
import { SettingsSection, SettingsSectionContent } from './settings-section'
import {
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@renderer/components/ui/form.tsx'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@renderer/components/ui/select.tsx'
import { Switch } from '@renderer/components/ui/switch.tsx'
import { Separator } from '@renderer/components/ui/separator.tsx'
import { Input } from '@renderer/components/ui/input.tsx'
import { EDITOR_PLACEHOLDERS, EditorType } from '#common/editor.ts'
import { LogLevel } from '../../../common/log-level'
import { Theme } from '../../../common/theme'

const themeItems = [
  { value: Theme.system, label: <Trans>Système</Trans> },
  { value: Theme.light, label: <Trans>Clair</Trans> },
  { value: Theme.dark, label: <Trans>Sombre</Trans> },
]

const localeItems = [
  { value: 'fr', label: 'Français' },
  { value: 'en', label: 'English' },
]

const logLevelItems = [
  { value: LogLevel.error, label: <Trans>Erreur</Trans> },
  { value: LogLevel.warn, label: <Trans>Avertissement</Trans> },
  { value: LogLevel.info, label: <Trans>Info</Trans> },
  { value: LogLevel.debug, label: <Trans>Debug</Trans> },
]

const editorItems = [
  { value: EditorType.system, label: <Trans>Application par défaut</Trans> },
  { value: EditorType.vscode, label: 'Visual Studio Code' },
  { value: EditorType.custom, label: <Trans>Commande personnalisée</Trans> },
]

// the placeholders of the custom editor command, kept out of the messages
const { 0: file, 1: line, 2: column } = EDITOR_PLACEHOLDERS

function SettingsPreferencesSection() {
  const editor = useFormContext().watch('editor') as EditorType | undefined

  return (
    <SettingsSection
      id="settings-preferences"
      title={<Trans>Préférences</Trans>}
    >
      <SettingsSectionContent className="flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-4">
          <FormField
            name="theme"
            render={({ field }) => (
              <FormItem className="flex flex-col gap-3">
                <FormLabel>
                  <Trans>Thème</Trans>
                </FormLabel>
                <FormControl>
                  <Select
                    items={themeItems}
                    value={field.value}
                    onValueChange={field.onChange}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {themeItems.map((item) => (
                        <SelectItem key={item.value} value={item.value}>
                          {item.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            name="locale"
            render={({ field }) => (
              <FormItem className="flex flex-col gap-3">
                <FormLabel>
                  <Trans>Langue</Trans>
                </FormLabel>
                <FormControl>
                  <Select
                    items={localeItems}
                    value={field.value}
                    onValueChange={field.onChange}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {localeItems.map((item) => (
                        <SelectItem key={item.value} value={item.value}>
                          {item.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          <FormField
            name="logLevel"
            render={({ field }) => (
              <FormItem className="flex flex-col gap-3">
                <FormLabel>
                  <Trans>Niveau de log</Trans>
                </FormLabel>
                <FormControl>
                  <Select
                    items={logLevelItems}
                    value={field.value}
                    onValueChange={field.onChange}
                  >
                    <SelectTrigger className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {logLevelItems.map((item) => (
                        <SelectItem key={item.value} value={item.value}>
                          {item.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
        <Separator />
        <FormField
          name="editor"
          render={({ field }) => (
            <FormItem className="flex flex-col gap-3">
              <FormLabel>
                <Trans>Éditeur de scripts</Trans>
              </FormLabel>
              <FormControl>
                <Select
                  items={editorItems}
                  value={field.value}
                  onValueChange={field.onChange}
                >
                  <SelectTrigger id="settings-editor" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {editorItems.map((item) => (
                      <SelectItem key={item.value} value={item.value}>
                        {item.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </FormControl>
              <FormMessage />
            </FormItem>
          )}
        />
        <p className="text-muted-foreground text-sm">
          {editor === EditorType.system ? (
            <Trans>
              Un clic sur une erreur des logs de compilation ouvre le script
              avec l'application associée aux fichiers .psc, sans aller à la
              ligne.
            </Trans>
          ) : (
            <Trans>
              Un clic sur une erreur des logs de compilation ouvre le script à
              sa ligne et sa colonne.
            </Trans>
          )}
        </p>
        {editor === EditorType.custom && (
          <FormField
            name="editorCommand"
            render={({ field }) => (
              <FormItem>
                <FormLabel>
                  <Trans>Commande de l'éditeur</Trans>
                </FormLabel>
                <FormControl>
                  <Input
                    id="settings-editor-command"
                    className="font-mono text-xs"
                    placeholder='"C:\Program Files\Notepad++\notepad++.exe" -n{line} -c{column} "{file}"'
                    spellCheck={false}
                    {...field}
                  />
                </FormControl>
                <FormDescription>
                  <Trans>
                    {file}, {line} et {column} sont remplacés par le script, sa
                    ligne et sa colonne. Sans {file}, le script est ajouté à la
                    fin.
                  </Trans>
                </FormDescription>
              </FormItem>
            )}
          />
        )}
        <Separator />
        <FormField
          name="telemetry"
          render={({ field }) => (
            <FormItem className="flex items-center justify-between">
              <FormLabel>
                <Trans>Données d'utilisation</Trans>
              </FormLabel>
              <FormControl>
                <Switch
                  checked={field.value}
                  onCheckedChange={field.onChange}
                />
              </FormControl>
            </FormItem>
          )}
        />
      </SettingsSectionContent>
    </SettingsSection>
  )
}

export default SettingsPreferencesSection
