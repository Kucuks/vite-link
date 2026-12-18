import pc from 'picocolors'

export type LogLevel = 'silent' | 'error' | 'warn' | 'info' | 'debug'

const LEVEL_WEIGHT: Record<LogLevel, number> = {
  silent: 0,
  error: 1,
  warn: 2,
  info: 3,
  debug: 4,
}

export interface Logger {
  readonly level: LogLevel
  info(message: string): void
  success(message: string): void
  warn(message: string): void
  error(message: string): void
  debug(message: string): void
}

let defaultLogLevel: LogLevel = 'info'

export function setDefaultLogLevel(level: LogLevel): void {
  defaultLogLevel = level
}

export function getDefaultLogLevel(): LogLevel {
  return defaultLogLevel
}

export function createLogger(scope = 'vite-link', level: LogLevel = defaultLogLevel): Logger {
  const prefix = pc.dim(`[${scope}]`)
  const allows = (target: LogLevel) => LEVEL_WEIGHT[level] >= LEVEL_WEIGHT[target]

  return {
    level,
    info: (message) => {
      if (allows('info')) console.log(`${prefix} ${message}`)
    },
    success: (message) => {
      if (allows('info')) console.log(`${prefix} ${pc.green(message)}`)
    },
    warn: (message) => {
      if (allows('warn')) console.warn(`${prefix} ${pc.yellow(message)}`)
    },
    error: (message) => {
      if (allows('error')) console.error(`${prefix} ${pc.red(message)}`)
    },
    debug: (message) => {
      if (allows('debug')) console.log(`${prefix} ${pc.dim(message)}`)
    },
  }
}
