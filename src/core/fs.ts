import { mkdir, readFile, stat } from 'node:fs/promises'
import { dirname, join, resolve } from 'node:path'

export async function fileExists(path: string): Promise<boolean> {
  try {
    const info = await stat(path)
    return info.isFile()
  } catch {
    return false
  }
}

export async function dirExists(path: string): Promise<boolean> {
  try {
    const info = await stat(path)
    return info.isDirectory()
  } catch {
    return false
  }
}

export async function ensureDir(path: string): Promise<void> {
  await mkdir(path, { recursive: true })
}

export async function readText(path: string): Promise<string> {
  return readFile(path, 'utf8')
}

export async function readJson<T = Record<string, unknown>>(path: string): Promise<T> {
  const text = await readText(path)
  return parseJsonc<T>(text)
}

export function parseJsonc<T = Record<string, unknown>>(input: string): T {
  const cleaned = stripTrailingCommas(stripJsonComments(input.replace(/^\uFEFF/, '')))
  return JSON.parse(cleaned) as T
}

export function stripJsonComments(input: string): string {
  let output = ''
  let inString = false
  let inBlockComment = false
  let inLineComment = false
  let quote = ''

  for (let i = 0; i < input.length; i += 1) {
    const char = input[i]
    const next = input[i + 1]

    if (inLineComment) {
      if (char === '\n' || char === '\r') {
        inLineComment = false
        output += char
      }
      continue
    }

    if (inBlockComment) {
      if (char === '*' && next === '/') {
        inBlockComment = false
        i += 1
      }
      continue
    }

    if (inString) {
      output += char
      if (char === '\\') {
        i += 1
        output += input[i] ?? ''
        continue
      }
      if (char === quote) {
        inString = false
      }
      continue
    }

    if (char === '"') {
      inString = true
      quote = char
      output += char
      continue
    }

    if (char === '/' && next === '/') {
      inLineComment = true
      i += 1
      continue
    }

    if (char === '/' && next === '*') {
      inBlockComment = true
      i += 1
      continue
    }

    output += char
  }

  return output
}

function stripTrailingCommas(input: string): string {
  let output = ''
  let inString = false

  for (let i = 0; i < input.length; i += 1) {
    const char = input[i]

    if (inString) {
      output += char
      if (char === '\\') {
        i += 1
        output += input[i] ?? ''
        continue
      }
      if (char === '"') inString = false
      continue
    }

    if (char === '"') {
      inString = true
      output += char
      continue
    }

    if (char === ',') {
      let lookahead = i + 1
      while (lookahead < input.length && /\s/.test(input[lookahead] ?? '')) {
        lookahead += 1
      }
      const nextToken = input[lookahead]
      if (nextToken === '}' || nextToken === ']') continue
    }

    output += char
  }

  return output
}

export async function findUp(name: string, start = process.cwd()): Promise<string | undefined> {
  let current = resolve(start)

  while (true) {
    const candidate = join(current, name)
    if (await fileExists(candidate)) return candidate

    const parent = dirname(current)
    if (parent === current) return undefined
    current = parent
  }
}

export function toPosixPath(path: string): string {
  return path.replaceAll('\\', '/')
}
