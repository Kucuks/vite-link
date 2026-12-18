import { spawn, type ChildProcess } from 'node:child_process'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'
import { dirExists, ensureDir } from '../core/fs'
import { getCompilerOptions, readTsconfig } from '../core/tsconfig'
import type { ResolvedViteLinkConfig } from '../types'

interface CommandSpec {
  command: string
  args: string[]
  shell: boolean
}

export async function runTypecheck(
  config: ResolvedViteLinkConfig,
  options: { signal?: AbortSignal } = {},
): Promise<void> {
  const tsc = resolveTypeScriptCompiler(config.root)
  const incrementalArgs = await resolveIncrementalArgs(config, 'typecheck.tsbuildinfo')
  await runCommand(
    tsc.command,
    [...tsc.args, '-p', config.typecheck.tsconfig, '--noEmit', ...incrementalArgs],
    config.root,
    {
      shell: tsc.shell,
      ...(options.signal ? { signal: options.signal } : {}),
    },
  )
}

export async function resolveIncrementalArgs(
  config: ResolvedViteLinkConfig,
  cacheFileName = 'typecheck.tsbuildinfo',
): Promise<string[]> {
  let compilerOptions = getCompilerOptions(config.tsconfigRaw)
  const typecheckTsconfig = resolve(config.root, config.typecheck.tsconfig)
  if (typecheckTsconfig !== config.tsconfig) {
    try {
      const loaded = await readTsconfig(typecheckTsconfig)
      compilerOptions = getCompilerOptions(loaded.json)
    } catch {
      // Fall back to resolved primary tsconfig options if custom file cannot be pre-read.
    }
  }

  if (
    compilerOptions.incremental === false ||
    typeof compilerOptions.tsBuildInfoFile === 'string'
  ) {
    return []
  }

  const nodeModulesDir = resolve(config.root, 'node_modules')
  if (!(await dirExists(nodeModulesDir))) return []

  const cacheDir = resolve(nodeModulesDir, '.vite-link')
  await ensureDir(cacheDir)
  return ['--incremental', '--tsBuildInfoFile', resolve(cacheDir, cacheFileName)]
}

export function startTypecheckWatcher(config: ResolvedViteLinkConfig): ChildProcess | undefined {
  if (config.typecheck.dev !== 'async') return undefined

  const tsc = resolveTypeScriptCompiler(config.root)
  const child = spawn(
    tsc.command,
    [...tsc.args, '-p', config.typecheck.tsconfig, '--noEmit', '--watch', '--preserveWatchOutput'],
    {
      cwd: config.root,
      stdio: 'inherit',
      shell: tsc.shell,
      env: process.env,
    },
  )
  child.on('error', (error) =>
    console.error(`[vite-link] typecheck watcher failed: ${error.message}`),
  )
  return child
}

export async function stopTypecheckWatcher(child: ChildProcess | undefined): Promise<void> {
  if (!child || child.exitCode !== null) return
  await new Promise<void>((resolvePromise) => {
    let settled = false
    const finish = () => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      resolvePromise()
    }
    const timer = setTimeout(() => {
      try {
        child.kill('SIGKILL')
      } catch {
        // Ignore already-exited child.
      }
      finish()
    }, 2_000)
    child.once('exit', finish)
    child.once('error', finish)
    try {
      child.kill('SIGTERM')
    } catch {
      finish()
    }
  })
}

export async function runCommand(
  command: string,
  args: string[],
  cwd: string,
  options: { shell?: boolean; env?: NodeJS.ProcessEnv; signal?: AbortSignal } = {},
): Promise<void> {
  if (options.signal?.aborted) {
    throw new Error(`Command aborted before start: ${command}`)
  }
  await new Promise<void>((resolvePromise, reject) => {
    const child = spawn(command, args, {
      cwd: resolve(cwd),
      stdio: 'inherit',
      shell: options.shell ?? process.platform === 'win32',
      env: options.env ?? process.env,
    })

    const onAbort = () => {
      try {
        child.kill('SIGTERM')
      } catch {
        // Ignore kill error on already exited process.
      }
      reject(new Error(`Command aborted: ${command} ${args.join(' ')}`))
    }
    options.signal?.addEventListener('abort', onAbort, { once: true })

    child.on('error', (error) => {
      options.signal?.removeEventListener('abort', onAbort)
      reject(error)
    })
    child.on('exit', (code) => {
      options.signal?.removeEventListener('abort', onAbort)
      if (options.signal?.aborted) return
      if (code === 0) resolvePromise()
      else reject(new Error(`${command} ${args.join(' ')} exited with code ${code ?? 'unknown'}`))
    })
  })
}

export function resolveTypeScriptCompiler(root: string): CommandSpec {
  for (const anchor of [resolve(root, 'package.json'), resolve(process.cwd(), 'package.json')]) {
    try {
      const req = createRequire(anchor)
      return {
        command: process.execPath,
        args: [req.resolve('typescript/bin/tsc')],
        shell: false,
      }
    } catch {
      // Try next resolution anchor.
    }
  }
  return {
    command: 'tsc',
    args: [],
    shell: process.platform === 'win32',
  }
}
