import type { IncomingMessage, ServerResponse } from 'node:http'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type Connect, type Plugin } from 'vite'

const sableKeys = [
  'SABLE_CHANNEL_ID',
  'SABLE_PUBLISH_TOKEN',
  'SABLE_RECEIVER_TOKEN',
  'SABLE_PASSPHRASE',
] as const

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'SABLE_')
  for (const key of sableKeys) {
    if (!process.env[key] && env[key]) {
      process.env[key] = env[key]
    }
  }

  return {
    plugins: [react(), sableApi()],
  }
})

function sableApi(): Plugin {
  return {
    name: 'sable-api',
    configureServer(server) {
      attach(server.middlewares)
    },
    configurePreviewServer(server) {
      attach(server.middlewares)
    },
  }
}

let polling = false

function attach(middlewares: Connect.Server) {
  middlewares.use((req, res, next) => {
    const path = req.url?.split('?')[0]
    if (path !== '/api/messages') {
      next()
      return
    }
    void handle(req, res)
  })

  if (polling) return
  polling = true
  void import('./server/messages.mjs')
    .then((api) => {
      api.startPolling()
    })
    .catch((error: unknown) => {
      const message = error instanceof Error ? error.message : 'Sable poll failed to start.'
      console.error(message)
    })
}

async function handle(req: IncomingMessage, res: ServerResponse) {
  try {
    const api = await import('./server/messages.mjs')
    if (req.method === 'GET') {
      sendJson(res, 200, api.listMessages())
      return
    }
    if (req.method === 'POST') {
      const body = await readJson(req)
      const text = typeof body.text === 'string' ? body.text : ''
      const published = await api.sendText(text)
      sendJson(res, 200, published)
      return
    }
    sendJson(res, 405, { error: 'Method not allowed.' })
  } catch (error) {
    const status =
      error &&
      typeof error === 'object' &&
      'status' in error &&
      typeof error.status === 'number'
        ? error.status
        : 500
    const message = error instanceof Error ? error.message : 'Request failed.'
    sendJson(res, status, { error: message })
  }
}

function readJson(req: IncomingMessage): Promise<{ text?: unknown }> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = []
    let size = 0
    req.on('data', (chunk: Buffer) => {
      size += chunk.length
      if (size > 64 * 1024) {
        reject(Object.assign(new Error('Request body is too large.'), { status: 413 }))
        req.destroy()
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => {
      const raw = Buffer.concat(chunks).toString('utf8')
      if (!raw) {
        resolve({})
        return
      }
      try {
        resolve(JSON.parse(raw) as { text?: unknown })
      } catch {
        reject(Object.assign(new Error('Request body must be JSON.'), { status: 400 }))
      }
    })
    req.on('error', reject)
  })
}

function sendJson(res: ServerResponse, status: number, body: unknown) {
  res.statusCode = status
  res.setHeader('content-type', 'application/json; charset=utf-8')
  res.setHeader('cache-control', 'no-store')
  res.end(JSON.stringify(body))
}
