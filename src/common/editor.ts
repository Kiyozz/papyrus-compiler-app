/*
 * 2026 Kiyozz.
 */

export enum EditorType {
  /** the application the system opens .psc files with, no line support */
  system = 'system',
  vscode = 'vscode',
  /** a command line written by the user, see `EDITOR_PLACEHOLDERS` */
  custom = 'custom',
}

export const EDITOR_PLACEHOLDERS = ['{file}', '{line}', '{column}'] as const

/** where a compiler message points to */
export interface SourceLocation {
  file: string
  line: number
  column: number
}

export const isEditorType = (value: unknown): value is EditorType =>
  (Object.values(EditorType) as unknown[]).includes(value)
