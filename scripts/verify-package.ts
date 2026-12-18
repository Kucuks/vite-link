import { execFileSync } from 'node:child_process'
import { dirname, join } from 'node:path'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { inspectPackedContent, readPackResult } from './package-content'

interface PackageExportTarget {
  import?: { types?: string; default?: string }
  require?: { types?: string; default?: string }
}

interface PackageManifest {
  name?: string
  private?: boolean
  files?: string[]
  bin?: Record<string, string>
  exports?: Record<string, PackageExportTarget>
  publishConfig?: { access?: string; registry?: string }
}

const inspectionRoot = mkdtempSync(join(tmpdir(), 'vite-link-package-inspection-'))
try {
  verifyPackage(inspectionRoot)
} finally {
  rmSync(inspectionRoot, { recursive: true, force: true })
}

function verifyPackage(packRoot: string): void {
  const manifest = JSON.parse(readFileSync('package.json', 'utf8')) as PackageManifest
  const errors: string[] = []

  if (manifest.name !== 'vite-link') errors.push('package name must be `vite-link`')
  if (manifest.private === true) errors.push('package must not be marked private')
  if (manifest.publishConfig?.access !== 'public') {
    errors.push('publishConfig.access must be `public`')
  }
  if (manifest.publishConfig?.registry !== 'https://registry.npmjs.org') {
    errors.push('publishConfig.registry must target the public npm registry')
  }
  const publicDocs = ['docs/ADAPTERS.md', 'docs/ARCHITECTURE.md', 'docs/CONFIGURATION.md']
  if (JSON.stringify(manifest.files) !== JSON.stringify(['dist', ...publicDocs, 'LICENSE'])) {
    errors.push('the npm file allowlist must contain only `dist`, the public guides, and `LICENSE`')
  }

  const output = runNpm(['pack', '--ignore-scripts', '--pack-destination', packRoot, '--json'])
  const packed = readPackResult(output, 'vite-link')
  const paths = new Set(packed.files.map((file) => file.path))
  const required = [
    'package.json',
    'README.md',
    'LICENSE',
    'docs/ADAPTERS.md',
    'docs/ARCHITECTURE.md',
    'docs/CONFIGURATION.md',
    'dist/index.js',
    'dist/index.cjs',
    'dist/index.d.ts',
    'dist/index.d.cts',
    'dist/plugin.js',
    'dist/plugin.cjs',
    'dist/plugin.d.ts',
    'dist/plugin.d.cts',
    'dist/nest.js',
    'dist/nest.cjs',
    'dist/nest.d.ts',
    'dist/nest.d.cts',
    'dist/runtime.js',
    'dist/runtime.cjs',
    'dist/runtime.d.ts',
    'dist/runtime.d.cts',
    'dist/cli/bin.js',
  ]

  for (const path of required) {
    if (!paths.has(path)) errors.push(`packed artifact is missing ${path}`)
  }

  // Verify every declared export target and bin path resolves in the packed archive.
  for (const [subpath, target] of Object.entries(manifest.exports ?? {})) {
    for (const condition of ['import', 'require'] as const) {
      const entry = target[condition]
      for (const field of ['types', 'default'] as const) {
        const ref = entry?.[field]?.replace(/^\.\//, '')
        if (!ref || !paths.has(ref)) {
          errors.push(
            `export "${subpath}" (${condition}.${field}) target missing: ${ref ?? 'unset'}`,
          )
        }
      }
    }
  }
  for (const [binName, binTarget] of Object.entries(manifest.bin ?? {})) {
    const normalized = binTarget.replace(/^\.\//, '')
    if (!paths.has(normalized)) errors.push(`bin "${binName}" target missing: ${normalized}`)
  }

  // Reject unused CLI CJS/declaration artifacts.
  for (const forbidden of ['dist/cli/bin.cjs', 'dist/cli/bin.d.ts', 'dist/cli/bin.d.cts']) {
    if (paths.has(forbidden)) errors.push(`unused CLI artifact should not be packed: ${forbidden}`)
  }

  for (const path of paths) {
    const content = execFileSync(
      'tar',
      ['-xOf', join(packRoot, packed.filename), `package/${path}`],
      { encoding: 'utf8', maxBuffer: 2_000_000 },
    )
    errors.push(...inspectPackedContent(path, content))
    if (path === 'dist/cli/bin.js' && !content.startsWith('#!/usr/bin/env node')) {
      errors.push('dist/cli/bin.js must start with a Node shebang')
    }
    if (
      !['package.json', 'README.md', 'LICENSE'].includes(path) &&
      !path.startsWith('dist/') &&
      !publicDocs.includes(path)
    ) {
      errors.push(`unexpected file in npm package: ${path}`)
    }
  }

  if (packed.files.length > 100) {
    errors.push(`package contains too many files: ${packed.files.length}`)
  }
  if (packed.size > 250_000) errors.push(`compressed package exceeds 250 kB: ${packed.size}`)
  if (packed.unpackedSize > 1_000_000) {
    errors.push(`unpacked package exceeds 1 MB: ${packed.unpackedSize}`)
  }

  if (errors.length > 0) {
    throw new Error(`Package inspection failed:\n- ${errors.join('\n- ')}`)
  }

  process.stdout.write(
    `[vite-link] packed archive inspection passed (${packed.files.length} files, ${packed.size} bytes compressed)\n`,
  )
}

function runNpm(args: string[]): string {
  if (process.env.npm_execpath) {
    return execFileSync(process.execPath, [process.env.npm_execpath, ...args], { encoding: 'utf8' })
  }
  if (process.platform !== 'win32') {
    return execFileSync('npm', args, { encoding: 'utf8' })
  }

  const npmCli = join(dirname(process.execPath), 'node_modules', 'npm', 'bin', 'npm-cli.js')
  return execFileSync(process.execPath, [npmCli, ...args], { encoding: 'utf8' })
}
