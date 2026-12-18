import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { mapConcurrent } from '../../src/core/concurrency'

export const DECORATED_MODULE_COUNT = 200

export async function createDecoratedFixture(root: string): Promise<void> {
  await mkdir(join(root, 'src'), { recursive: true })
  await writeFile(
    join(root, 'package.json'),
    JSON.stringify({ type: 'commonjs', dependencies: { 'reflect-metadata': '^0.2.2' } }),
  )
  await writeFile(
    join(root, 'tsconfig.build.json'),
    JSON.stringify({
      compilerOptions: {
        target: 'ES2022',
        module: 'ESNext',
        moduleResolution: 'Bundler',
        experimentalDecorators: true,
        emitDecoratorMetadata: true,
        isolatedModules: true,
        baseUrl: '.',
        paths: { '@app/*': ['src/*'] },
      },
    }),
  )

  const imports: string[] = []
  const names: string[] = []
  await mapConcurrent(
    Array.from({ length: DECORATED_MODULE_COUNT }, (_, index) => index),
    32,
    async (index) => {
      const id = String(index).padStart(4, '0')
      const hasAlias = index % 20 === 0
      const depImport =
        index > 0
          ? `import { Service${String(index - 1).padStart(4, '0')} } from '@app/svc-${String(index - 1).padStart(4, '0')}'\n`
          : ''
      const depParam =
        index > 0 ? `public readonly dep: Service${String(index - 1).padStart(4, '0')}` : ''
      const source = [
        depImport,
        'function Injectable(): ClassDecorator { return () => {} }',
        hasAlias
          ? 'type Label = string\nfunction Prop(): PropertyDecorator { return () => {} }'
          : '',
        '@Injectable()',
        `export class Service${id} {`,
        hasAlias ? '  @Prop() label!: Label' : '',
        `  constructor(${depParam}) {}`,
        `  id() { return ${index} }`,
        '}',
        '',
      ].join('\n')
      await writeFile(join(root, `src/svc-${id}.ts`), source)
    },
  )

  for (let index = 0; index < DECORATED_MODULE_COUNT; index += 1) {
    const id = String(index).padStart(4, '0')
    imports.push(`import { Service${id} } from '@app/svc-${id}'`)
    names.push(`Service${id}`)
  }

  await writeFile(
    join(root, 'src/main.ts'),
    [
      "import 'reflect-metadata'",
      ...imports,
      `export const services = [${names.join(', ')}]`,
      'export const count = services.length',
      '',
    ].join('\n'),
  )
}
