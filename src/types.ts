import type ts from 'typescript'
import type { Plugin, PluginOption, UserConfig } from 'vite'
import type { LogLevel } from './core/logger'

export type ModuleFormat = 'auto' | 'esm' | 'cjs'
export type DevStrategy = 'restart'
export type TypecheckMode = false | 'async' | 'before' | 'parallel'
export type DiagnosticSeverity = 'info' | 'warn' | 'error' | 'fatal'
export type DiagnosticRuleLevel = DiagnosticSeverity | 'off'
export type DiagnosticReportFormat = 'text' | 'json' | 'sarif'

export interface AssetPattern {
  include: string | string[]
  exclude?: string | string[]
  base?: string
  outDir?: string
  restart?: boolean
}

export interface RestartOptions {
  debounce?: number
  gracefulTimeout?: number
  killSignal?: NodeJS.Signals
  forceKillSignal?: NodeJS.Signals
  killTree?: boolean
  nodeArgs?: string[]
  env?: Record<string, string>
}

export interface DevOptions extends RestartOptions {
  strategy?: DevStrategy
  port?: number
  /** Primary entry key or path to run in dev mode when multiple entries are configured. */
  entry?: string | undefined
  /** Restart the child process automatically when mode-relevant `.env*` files change. */
  watchEnv?: boolean
}

export interface BuildOptions {
  outDir?: string
  emptyOutDir?: boolean
  sourcemap?: boolean | 'inline' | 'hidden'
  minify?: false | 'oxc' | 'esbuild' | 'terser'
  target?: string | string[]
  format?: ModuleFormat
  entryFileName?: string
  chunkFileNames?: string
  preserveModules?: boolean
}

export interface TypecheckOptions {
  dev?: TypecheckMode
  build?: TypecheckMode
  tsconfig?: string
}

export interface MetadataOptions {
  enabled?: boolean
  commands?: string[]
  watch?: boolean
  watchPaths?: string[]
  watchExtensions?: string[]
}

export interface DiagnosticsOptions {
  enabled?: boolean
  strict?: boolean
  scanSource?: boolean
  failOn?: DiagnosticSeverity
  rules?: Record<string, DiagnosticRuleLevel>
}

export interface ExternalOptions {
  dependencies?: boolean
  devDependencies?: boolean
  peerDependencies?: boolean
  include?: Array<string | RegExp>
  exclude?: Array<string | RegExp>
  alwaysExternal?: Array<string | RegExp>
  noExternal?: Array<string | RegExp>
}

export interface MonorepoOptions {
  dedupe?: string[]
}

export interface EnvOptions {
  inline?: string[]
  keepRuntime?: boolean
  forbidInlineSecrets?: boolean
  allowInline?: string[]
  secretPatterns?: Array<string | RegExp>
}

export interface ViteLinkOptions {
  root?: string
  entry?: string | Record<string, string>
  tsconfig?: string
  sourceRoot?: string
  clearScreen?: boolean
  logLevel?: LogLevel
  autoI18n?: boolean
  build?: BuildOptions
  dev?: DevOptions
  assets?: AssetPattern[]
  typecheck?: boolean | TypecheckOptions
  metadata?: false | MetadataOptions
  diagnostics?: boolean | DiagnosticsOptions
  external?: ExternalOptions
  monorepo?: MonorepoOptions
  env?: EnvOptions
  tsconfigPaths?: boolean
  adapters?: ViteLinkAdapter[]
}

export interface ResolvedViteLinkConfig {
  root: string
  mode: string
  entry: string
  entries: Record<string, string>
  tsconfig: string
  sourceRoot: string
  clearScreen: boolean
  logLevel: LogLevel
  autoI18n: boolean
  build: Required<BuildOptions>
  dev: Required<Omit<DevOptions, 'env' | 'entry'>> & {
    entry: string | undefined
    env: Record<string, string>
  }
  assets: AssetPattern[]
  typecheck: Required<TypecheckOptions>
  metadata: Required<MetadataOptions>
  diagnostics: Required<DiagnosticsOptions>
  external: Required<ExternalOptions>
  monorepo: Required<MonorepoOptions>
  env: Required<EnvOptions>
  tsconfigPaths: boolean
  adapters: ViteLinkAdapter[]
  configFile: string | undefined
  packageJsonPath: string | undefined
  tsconfigRaw: Record<string, unknown>
  packageJson: Record<string, unknown>
  originalOptions: ViteLinkOptions
}

export interface Diagnostic {
  code: string
  severity: DiagnosticSeverity
  message: string
  file?: string | undefined
  line?: number | undefined
  column?: number | undefined
  endLine?: number | undefined
  hint?: string | undefined
  ruleUrl?: string | undefined
}

export interface SourceDiagnosticContext {
  config: ResolvedViteLinkConfig
  file: string
  text: string
  sourceFile: ts.SourceFile
}

export interface ViteLinkAdapter {
  name: string
  plugins?: (options: ViteLinkOptions | ResolvedViteLinkConfig) => Plugin[]
  configDiagnostics?: (config: ResolvedViteLinkConfig) => Diagnostic[] | Promise<Diagnostic[]>
  sourceDiagnostics?: (context: SourceDiagnosticContext) => Diagnostic[] | Promise<Diagnostic[]>
}

export interface ViteLinkPlugin extends Plugin {
  __viteLink?: {
    options: ViteLinkOptions
  }
}

export interface ViteLinkManagedPlugin extends Plugin {
  __viteLinkManaged?: true
}

export type ViteLinkPluginOption = PluginOption[]

export interface LoadedViteLinkConfig {
  viteConfig: UserConfig
  viteLinkOptions: ViteLinkOptions
  configFile: string | undefined
}
