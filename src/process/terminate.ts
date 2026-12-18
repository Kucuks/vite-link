import { spawn, type ChildProcess } from 'node:child_process'
import { statSync } from 'node:fs'
import { resolve } from 'node:path'
import type { ResolvedViteLinkConfig } from '../types'

export function resolveDevEmittedEntry(config: ResolvedViteLinkConfig): string {
  const entryKeys = Object.keys(config.entries)
  const selectedKey =
    config.dev.entry && config.dev.entry in config.entries
      ? config.dev.entry
      : (entryKeys[0] ?? 'main')
  const fileName =
    entryKeys.length > 1
      ? config.build.entryFileName.replaceAll('[name]', selectedKey)
      : config.build.entryFileName
  return resolve(config.root, config.build.outDir, fileName)
}

export function isDirectorySync(path: string): boolean {
  try {
    return statSync(path).isDirectory()
  } catch {
    return false
  }
}

export function getEnvFilesSignature(root: string, mode: string): string {
  const files = ['.env', '.env.local', `.env.${mode}`, `.env.${mode}.local`]
  let signature = ''
  for (const file of files) {
    try {
      const info = statSync(resolve(root, file))
      signature += `${info.mtimeMs}:${info.size}|`
    } catch {
      signature += '-|'
    }
  }
  return signature
}

export function terminateChild(
  child: ChildProcess,
  signal: NodeJS.Signals,
  killTree: boolean,
  onError: (error: unknown) => void,
  onFailure?: () => void,
): void {
  if (killTree && child.pid !== undefined) {
    if (process.platform === 'win32' && signal === 'SIGKILL') {
      const killer = spawn('taskkill', ['/pid', String(child.pid), '/t', '/f'], {
        stdio: 'ignore',
        windowsHide: true,
      })
      killer.once('error', () => {
        try {
          child.kill(signal)
        } catch (error) {
          onError(error)
          onFailure?.()
        }
      })
      return
    }
    if (process.platform !== 'win32') {
      try {
        process.kill(-child.pid, signal)
        return
      } catch {
        // Fall back to direct child signaling if process group no longer exists.
      }
    }
  }
  try {
    child.kill(signal)
  } catch (error) {
    onError(error)
    onFailure?.()
  }
}
