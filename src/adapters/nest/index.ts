import { viteLink } from '../../plugin'
import type { ViteLinkAdapter, ViteLinkOptions, ViteLinkPluginOption } from '../../types'
import { runNestConfigDiagnostics, runNestSourceDiagnostics } from './diagnostics'
import {
  createNestEntryReflectPlugin,
  createNestTypeScriptTransformPlugin,
  type NestCompilerMode,
  type NestTransformOptions,
} from './typescript-transform'

export type { NestCompilerMode, NestTransformOptions }

const NEST_ALWAYS_EXTERNAL = [
  '@nestjs/common',
  '@nestjs/core',
  '@nestjs/microservices',
  '@nestjs/platform-express',
  '@nestjs/platform-fastify',
  '@nestjs/websockets',
  'reflect-metadata',
  'rxjs',
  'class-transformer',
  'class-validator',
]

const NEST_DEDUPE = ['@nestjs/common', '@nestjs/core', 'reflect-metadata', 'rxjs']

export const nestAdapter: ViteLinkAdapter = {
  name: 'nest',
  plugins: (options) => {
    const resolved = options as NestTransformOptions
    const orig =
      'originalOptions' in options ? (options.originalOptions as NestTransformOptions) : resolved
    const merged: NestTransformOptions = {
      ...resolved,
      ...(orig.compiler ? { compiler: orig.compiler } : {}),
      ...(orig.transformers ? { transformers: orig.transformers } : {}),
      ...(typeof orig.transformCache === 'boolean' ? { transformCache: orig.transformCache } : {}),
    }
    return [createNestEntryReflectPlugin(merged), createNestTypeScriptTransformPlugin(merged)]
  },
  configDiagnostics: runNestConfigDiagnostics,
  sourceDiagnostics: runNestSourceDiagnostics,
}

export function defineNestViteLinkConfig(options: NestTransformOptions = {}): NestTransformOptions {
  return {
    ...options,
    external: {
      ...options.external,
      alwaysExternal: [...NEST_ALWAYS_EXTERNAL, ...(options.external?.alwaysExternal ?? [])],
    },
    monorepo: {
      ...options.monorepo,
      dedupe: [...new Set([...NEST_DEDUPE, ...(options.monorepo?.dedupe ?? [])])],
    },
    adapters: [nestAdapter, ...(options.adapters ?? []).filter(({ name }) => name !== 'nest')],
  }
}

export function nest(options: NestTransformOptions = {}): ViteLinkPluginOption {
  return viteLink(defineNestViteLinkConfig(options as ViteLinkOptions))
}

export default nest
export {
  createNestEntryReflectPlugin,
  createNestTypeScriptTransformPlugin,
} from './typescript-transform'
