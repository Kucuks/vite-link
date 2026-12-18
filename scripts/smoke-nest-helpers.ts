import { spawn, type ChildProcess } from 'node:child_process'
import { readFile, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'

export async function verifyBunMaintenance(fixtureRoot: string): Promise<void> {
  await writeFile(
    join(fixtureRoot, 'src/maintenance.ts'),
    `import { AppService } from './app.service'
function run(): boolean {
  return new AppService().health().ok
}
if (!run()) throw new Error('Unexpected maintenance result')
`,
  )
  await writeFile(
    join(fixtureRoot, 'build-maintenance.ts'),
    `import { readFile } from 'node:fs/promises'
import { createNestTypeScriptTransformPlugin } from 'vite-link/nest'

const entry = 'src/maintenance.ts'
const plugin = createNestTypeScriptTransformPlugin({ entry })
const transform = typeof plugin.transform === 'function' ? plugin.transform : plugin.transform.handler
const result = await Bun.build({
  entrypoints: [entry],
  naming: 'maintenance.cjs',
  outdir: 'dist',
  target: 'node',
  format: 'cjs',
  packages: 'external',
  plugins: [{
    name: 'nest-transform',
    setup(build) {
      build.onLoad({ filter: /\\.ts$/ }, async ({ path }) => {
        const output = await transform(await readFile(path, 'utf8'), path)
        if (output) return { contents: output.code, loader: 'js' }
      })
    },
  }],
})
if (!result.success) throw new AggregateError(result.logs, 'Bun maintenance build failed')
`,
  )
  await runSmokeCommand('bun', ['build-maintenance.ts'], fixtureRoot)
  const outputFile = join(fixtureRoot, 'dist/maintenance.cjs')
  const output = await readFile(outputFile, 'utf8')
  if (output.includes('@oxc-project/runtime')) {
    throw new Error('Bun maintenance output imports external decorator helpers')
  }
  await runSmokeCommand(process.execPath, [outputFile], fixtureRoot)
  console.log('[smoke] Bun maintenance build and Node metadata checks passed')
}

export async function verifySmokeServer(
  fixtureRoot: string,
  fixturePort: number,
  label: string,
): Promise<void> {
  const child = spawn(process.execPath, ['--enable-source-maps', 'dist/main.cjs'], {
    cwd: fixtureRoot,
    stdio: ['ignore', 'pipe', 'pipe'],
    env: { ...process.env, PORT: String(fixturePort) },
  })
  console.log(`[smoke] starting ${label} fixture pid=${child.pid ?? 'unknown'} port=${fixturePort}`)

  let output = ''
  child.stdout.on('data', (chunk) => {
    output += chunk.toString()
  })
  child.stderr.on('data', (chunk) => {
    output += chunk.toString()
  })

  try {
    try {
      const response = await retryFetch(`http://127.0.0.1:${fixturePort}/health`, 60_000)
      const json = (await response.json()) as { ok?: boolean; source?: string }
      if (json.ok !== true || json.source !== 'vite-link-smoke') {
        throw new Error(`Unexpected /health response: ${JSON.stringify(json)}`)
      }
    } catch (error) {
      const detail = output.trim() || '(no child-process output)'
      throw new Error(`${label} server failed (exit=${child.exitCode ?? 'running'}):\n${detail}`, {
        cause: error,
      })
    }
  } finally {
    child.kill('SIGTERM')
    await waitForExit(child, 5_000).catch(() => child.kill('SIGKILL'))
  }
}

export async function runSmokeCommand(command: string, args: string[], cwd: string): Promise<void> {
  await new Promise<void>((resolvePromise, reject) => {
    const npmCli =
      command === 'npm'
        ? (process.env.npm_execpath ??
          (process.platform === 'win32'
            ? join(dirname(process.execPath), 'node_modules', 'npm', 'bin', 'npm-cli.js')
            : undefined))
        : undefined
    const executable = npmCli ? process.execPath : command
    const executableArgs = npmCli ? [npmCli, ...args] : args
    const child = spawn(executable, executableArgs, {
      cwd,
      stdio: 'inherit',
      env: process.env,
    })
    child.on('error', reject)
    child.on('exit', (code) => {
      if (code === 0) resolvePromise()
      else reject(new Error(`${command} ${args.join(' ')} failed with exit code ${code}`))
    })
  })
}

async function retryFetch(url: string, timeoutMs: number): Promise<Response> {
  const started = Date.now()
  let lastError: unknown
  while (Date.now() - started < timeoutMs) {
    try {
      const response = await fetch(url)
      if (response.ok) return response
      lastError = new Error(`HTTP ${response.status}`)
    } catch (error) {
      lastError = error
    }
    await new Promise((resolvePromise) => setTimeout(resolvePromise, 100))
  }
  throw lastError instanceof Error ? lastError : new Error(`Timed out fetching ${url}`)
}

async function waitForExit(child: ChildProcess, timeoutMs: number): Promise<void> {
  if (child.exitCode !== null) return
  await new Promise<void>((resolvePromise, reject) => {
    const timer = setTimeout(() => reject(new Error('Timed out waiting for child exit')), timeoutMs)
    child.once('exit', () => {
      clearTimeout(timer)
      resolvePromise()
    })
  })
}
