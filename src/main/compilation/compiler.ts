/*
 * 2026 Kiyozz.
 */

import type { CompileOptions } from '#common/types/compilation-result.ts'

export interface CompileResult {
  /** raw compiler output */
  output: string
  /** name given to the compiler, namespaced when the script declares one */
  name: string
  /** absolute path of the pex the compiler writes */
  pexPath: string
}

export abstract class Compiler {
  abstract compile(
    scriptPath: string,
    options?: CompileOptions,
  ): Promise<CompileResult>
}
