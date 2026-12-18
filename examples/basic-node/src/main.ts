import { createServer } from 'node:http'
import { runManagedBootstrap } from 'vite-link/runtime'

async function start() {
  const server = createServer((_request, response) => {
    response.setHeader('content-type', 'application/json')
    response.end(JSON.stringify({ ok: true, service: 'basic-node' }))
  })

  await new Promise<void>((resolve) => {
    server.listen(Number(process.env.PORT ?? 3000), '127.0.0.1', resolve)
  })

  return {
    closeAllConnections: () => server.closeAllConnections(),
    close: () =>
      new Promise<void>((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()))
      }),
  }
}

runManagedBootstrap(start).catch(() => {})
