import { stat } from 'node:fs/promises'
import { resolve } from 'node:path'
import type { ResolvedViteLinkConfig } from '../types'

export interface BuildValidationResult {
  entry: string
  size: number
  entries?: Array<{ name: string; entry: string; size: number }>
}

export async function validateBuildOutput(
  config: ResolvedViteLinkConfig,
): Promise<BuildValidationResult> {
  const entryKeys = Object.keys(config.entries)
  const multiEntry = entryKeys.length > 1
  const expectedFiles = multiEntry
    ? entryKeys.map((name) => ({
        name,
        file: resolve(
          config.root,
          config.build.outDir,
          config.build.entryFileName.replaceAll('[name]', name),
        ),
      }))
    : [
        {
          name: 'main',
          file: resolve(config.root, config.build.outDir, config.build.entryFileName),
        },
      ]

  const validated = await Promise.all(
    expectedFiles.map(async ({ name, file }) => {
      try {
        const info = await stat(file)
        if (!info.isFile()) throw new Error(`Build entry is not a file: ${file}`)
        if (info.size === 0) throw new Error(`Build entry is empty: ${file}`)
        return { name, entry: file, size: info.size }
      } catch (error) {
        if (error instanceof Error && error.message.startsWith('Build entry')) throw error
        throw new Error(
          `Expected build entry was not emitted: ${file}. Check build.entryFileName, build.format and Vite output settings.`,
          { cause: error },
        )
      }
    }),
  )

  const primary = validated[0] as { name: string; entry: string; size: number }
  return multiEntry
    ? { entry: primary.entry, size: primary.size, entries: validated }
    : { entry: primary.entry, size: primary.size }
}
