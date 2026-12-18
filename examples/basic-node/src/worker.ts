import { runManagedBootstrap } from 'vite-link/runtime'

async function startWorker() {
  const timer = setInterval(() => {
    // Periodic background job heartbeat.
  }, 5_000)

  return {
    close: () => {
      clearInterval(timer)
    },
  }
}

runManagedBootstrap(startWorker).catch(() => {})
