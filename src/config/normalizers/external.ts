import type { ExternalOptions } from '../../types'
import { getPackageDependencyNames } from '../../core/package'

const DEFAULT_EXTERNAL = [
  'typeorm',
  'mikro-orm',
  '@mikro-orm/core',
  '@prisma/client',
  'prisma',
  'mongoose',
  'sequelize',
  'pg',
  'mysql2',
  'sqlite3',
  'better-sqlite3',
  'bcrypt',
  'bcryptjs',
  'argon2',
  'sharp',
  'canvas',
  'grpc',
  '@grpc/grpc-js',
]

export function normalizeExternal(
  value: ExternalOptions | undefined,
  packageJson: Record<string, unknown>,
): Required<ExternalOptions> {
  const dependencies = value?.dependencies ?? true
  const devDependencies = value?.devDependencies ?? false
  const peerDependencies = value?.peerDependencies ?? true
  const dependencyNames = getPackageDependencyNames(packageJson, {
    dependencies,
    devDependencies,
    peerDependencies,
  })

  return {
    dependencies,
    devDependencies,
    peerDependencies,
    include: deduplicatePatterns([...dependencyNames, ...(value?.include ?? [])]),
    exclude: value?.exclude ?? [],
    alwaysExternal: deduplicatePatterns([...DEFAULT_EXTERNAL, ...(value?.alwaysExternal ?? [])]),
    noExternal: value?.noExternal ?? [],
  }
}

function deduplicatePatterns(patterns: Array<string | RegExp>): Array<string | RegExp> {
  const seen = new Set<string>()
  const output: Array<string | RegExp> = []
  for (const pattern of patterns) {
    if (typeof pattern === 'string') {
      if (seen.has(pattern)) continue
      seen.add(pattern)
    }
    output.push(pattern)
  }
  return output
}
