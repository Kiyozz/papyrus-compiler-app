/*
 * 2022-2026 Kiyozz.
 */

export interface CompileOptions {
  /** overrides the output folder of the settings, ignored when empty */
  output?: string
}

export interface CompilationResult {
  script: string
  output: string
  success: boolean
  /** absolute path of the compiled pex, undefined when the compilation failed */
  pexPath?: string
}
