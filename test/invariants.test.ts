import { mkdir, rm, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { compileTsconfigAliases } from '../src/core/alias'
import { isAbsoluteOrParentPath, isOutside } from '../src/core/path-safety'
import { readTsconfig } from '../src/core/tsconfig'
import { RestartController } from '../src/process/restart-controller'
import { createFixture } from './helpers'

const fixtures: string[] = []

async function createFilesFixture(files: Record<string, string>): Promise<string> {
  const root = await createFixture()
  fixtures.push(root)
  for (const [rel, content] of Object.entries(files)) {
    const full = join(root, rel)
    await mkdir(dirname(full), { recursive: true })
    await writeFile(full, content, 'utf8')
  }
  return root
}

afterEach(async () => {
  await Promise.all(
    fixtures
      .splice(0)
      .map((dir) => rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 50 })),
  )
})

function createPrng(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = Math.imul(state ^ (state >>> 15), 1 | state)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

describe('deterministic property-based invariants (KUCUKS-TEST 1.0.1)', () => {
  it('preserves alias regex soundness and path-safety boundaries across generated cases', () => {
    const rand = createPrng(20260418)
    const tokens = ['app', 'shared', 'core', 'infra', 'feature', 'domain']

    for (let i = 0; i < 40; i += 1) {
      const scope = `@${tokens[Math.floor(rand() * tokens.length)]}${i}`
      const dir = `src/${tokens[Math.floor(rand() * tokens.length)]}`
      const compiled = compileTsconfigAliases(
        { compilerOptions: { baseUrl: '.', paths: { [`${scope}/*`]: [`${dir}/*`] } } },
        join(process.cwd(), 'tsconfig.json'),
      )
      expect(compiled.hasMultiTargetPaths).toBe(false)
      const rule = compiled.aliases[0]!
      const find = rule.find as RegExp
      const leaf = `mod-${i}/index`
      expect(find.test(`${scope}/${leaf}`)).toBe(true)
      expect(find.test(`${scope}-other/${leaf}`)).toBe(false)
      expect(`${scope}/${leaf}`.replace(find, rule.replacement)).toContain(`${dir}/${leaf}`)
    }

    for (const safe of ['..foo', 'a/..b', 'nested/file.ts', '']) {
      expect(isOutside(safe)).toBe(false)
    }
    for (const unsafe of ['..', '../x', '..\\x', '/abs/path']) {
      expect(isOutside(unsafe)).toBe(true)
      expect(isAbsoluteOrParentPath(unsafe)).toBe(true)
    }
  })

  it('maintains strict tsconfig extends paths override and ${configDir} expansion across chains', async () => {
    const rand = createPrng(99123)
    for (let trial = 0; trial < 8; trial += 1) {
      const parentKey = `@base${trial}/*`
      const childKey = `@pkg${Math.floor(rand() * 100)}/*`
      const root = await createFilesFixture({
        'tsconfig.base.json': `{
          // Base config with trailing comma
          "compilerOptions": {
            "paths": { "${parentKey}": ["\${configDir}/shared/*"], },
          }
        }`,
        'apps/api/tsconfig.json': JSON.stringify({
          extends: '../../tsconfig.base.json',
          compilerOptions: {
            paths: { [childKey]: ['${configDir}/src/*'] },
          },
        }),
      })
      const loaded = await readTsconfig(join(root, 'apps/api/tsconfig.json'))
      const compilerOptions = loaded.json.compilerOptions as { paths: Record<string, string[]> }
      expect(Object.keys(compilerOptions.paths)).toEqual([childKey])
      expect(compilerOptions.paths[childKey]![0]).toBe(join(root, 'apps/api/src/*'))
    }
  })

  it('guarantees RestartController serialization and post-close silence across randomized bursts', async () => {
    const rand = createPrng(77711)
    for (let trial = 0; trial < 10; trial += 1) {
      let active = 0
      let maxActive = 0
      let runs = 0
      let closedFlag = false
      let ranAfterClose = false
      const controller = new RestartController(5, async () => {
        if (closedFlag) ranAfterClose = true
        active += 1
        maxActive = Math.max(maxActive, active)
        runs += 1
        await new Promise((res) => setTimeout(res, 2 + Math.floor(rand() * 4)))
        active -= 1
      })

      const burst = 5 + Math.floor(rand() * 20)
      for (let step = 0; step < burst; step += 1) {
        if (rand() < 0.2) void controller.flush()
        else controller.schedule()
      }
      await new Promise((res) => setTimeout(res, 25))
      await controller.close()
      closedFlag = true
      controller.schedule()
      await controller.flush()

      expect(maxActive).toBeLessThanOrEqual(1)
      expect(runs).toBeGreaterThanOrEqual(1)
      expect(ranAfterClose).toBe(false)
    }
  })
})
