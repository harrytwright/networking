import { once } from 'node:events'
import Fastify from 'fastify'
import networking, { States } from '@harrytwright/networking'

const port = Number(process.env.PORT ?? 3000)

const fastify = Fastify({ logger: false })
fastify.get('/', async () => ({ status: 'ok' }))
fastify.addHook('onClose', async () => {
  console.log('Fastify onClose hooks ran')
})

// #region fastify
networking.closure(() => { console.log('Closure ran') })

// Fastify owns its server, so attach it rather than passing a listener
const server = networking.createServer().setHTTP(fastify)
server.on('error', (error: Error) => { console.error(error) })

// Shutdown closes the attached server; Fastify's onClose hooks only run through fastify.close().
// The wrapper may take up to closeTimeout to drain requests, so this closure must outlast it.
const drainAllowanceMs = 500
const hasReachedConnected = (state: States) => state === States.connected || state === States.disconnecting
networking.closure(async () => {
  if (hasReachedConnected(server.readyState)) await once(server, 'close')
  await fastify.close()
}, server.closeTimeout + drainAllowanceMs)

networking.watchSignals()

await fastify.listen({ port, host: '127.0.0.1' })
console.log(`Listening on port ${port}`)
// #endregion
