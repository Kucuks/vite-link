import { defineConfig } from 'vite'
import viteLink from 'vite-link'

export default defineConfig({
  plugins: [
    viteLink({
      entry: {
        main: 'src/main.ts',
        worker: 'src/worker.ts',
      },
      build: { format: 'esm', outDir: 'dist' },
      typecheck: { dev: 'async', build: 'parallel' },
      diagnostics: true,
    }),
  ],
})
