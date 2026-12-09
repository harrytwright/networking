import { once } from 'node:events'
import Fastify from 'fastify'
import networking from '@harrytwright/networking'

const port = Number(process.env.PORT ?? 3000)

const fastify = Fastify({ logger: false })
fastify.get('/', async () => ({ status: 'ok' }))
fastify.addHook('onClose', async () => {
  console.log('Fastify onClose hooks ran')
})

// #region fastify
networking.closure(() => { console.log('Closure ran') })

// Fastify owns its server, so attach it rather than passing a listener
const server = networking.server.setHTTP(fastify)
server.on('error', (error: Error) => { console.error(error) })

// Shutdown closes the attached server; Fastify's onClose hooks only run through fastify.close().
// The wrapper may take up to closeTimeout to drain requests, so this closure must outlast it.
const drainAllowanceMs = 500
networking.closure(async () => {
  if (server.raw != null) await once(server, 'close')
  await fastify.close()
}, server.closeTimeout + drainAllowanceMs)

await fastify.listen({ port, host: '127.0.0.1' })

// Attaching does not arm signal watching (issue #41), so wire SIGTERM to shutdown once listening
process.once('SIGTERM', () => { networking.shutdown('SIGTERM') })
console.log(`Listening on port ${port}`)
// #endregion
