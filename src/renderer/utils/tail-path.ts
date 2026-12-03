/*
 * 2026 Kiyozz.
 */

/**
 * Last `segments` segments of a Windows or posix path, joined with the
 * separator the path uses. Output folders nearly all end with `Scripts`: the
 * parent is what tells them apart.
 */
export const tailPath = (path: string, segments = 2): string => {
  const separator = path.includes('\\') ? '\\' : '/'

  return path
    .split(/[\\/]+/)
    .filter((s) => s !== '')
    .slice(-segments)
    .join(separator)
}
