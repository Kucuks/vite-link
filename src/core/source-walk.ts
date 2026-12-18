import { readdir } from 'node:fs/promises'
import { join, resolve } from 'node:path'

const IGNORED_DIRS = new Set(['node_modules', '.git'])

/**
 * Fast, zero-dependency recursive TypeScript source walker using native `readdir`.
 * Prunes `node_modules`, `.git`, and the resolved build `outDir` before descending,
 * and ignores symbolic links (matching `followSymbolicLinks: false`).
 */
export async function walkSourceFiles(sourceRoot: string, outDir: string): Promise<string[]> {
  const normalizedOutDir = normalizeDirKey(resolve(outDir))
  const results: string[] = []
  const stack: string[] = [resolve(sourceRoot)]

  while (stack.length > 0) {
    const current = stack.pop()
    if (!current) continue
    let entries
    try {
      entries = await readdir(current, { withFileTypes: true })
    } catch {
      continue
    }
    for (const entry of entries) {
      if (entry.isSymbolicLink()) continue
      const name = entry.name
      const fullPath = join(current, name)
      if (entry.isDirectory()) {
        if (IGNORED_DIRS.has(name) || normalizeDirKey(fullPath) === normalizedOutDir) continue
        stack.push(fullPath)
      } else if (entry.isFile() && isDiagnosticSourceFile(name)) {
        results.push(fullPath)
      }
    }
  }

  return results.sort()
}

function isDiagnosticSourceFile(name: string): boolean {
  if (!(name.endsWith('.ts') || name.endsWith('.mts') || name.endsWith('.cts'))) return false
  if (name.endsWith('.d.ts') || name.endsWith('.d.mts') || name.endsWith('.d.cts')) return false
  if (name.endsWith('.test.ts') || name.endsWith('.spec.ts')) return false
  return true
}

function normalizeDirKey(path: string): string {
  return process.platform === 'win32' ? path.toLowerCase() : path
}
