---
title: Attaching servers
group: Concepts
---

Server objects, `HTTPServer` and `TCPServer`, are designed to be wrappers, wrapping a TCP or HTTP server, or even a 
custom server. This tacks on our socket-lifecycle logic and hooks them into the cleanup process handled by `networking`.

## Why attach a server

You might have an external server framework, which follows the general convention within the Node.js ecosystem, 
which is that they build on the in-house `http.Server` class and expose it. `Fastify` is a popular example of this,
exposing it as `fastify.server`.

By attaching `Fastify` to `networking`, you can leverage our added features without having to handle them yourself, 
reducing boilerplate and ensuring graceful shutdowns.

## Creating a wrapper to attach to

To attach a server, this must happen on a new server instance. This is because when a `Networking` object is created 
it automatically generates a new server instance, which is the default entrypoint to the application. To create a 
new wrapper, you should use `networking.createServer()`.

An example which uses `Fastify`:

```typescript
import Fastify from 'fastify'
import networking from '@harrytwright/networking'

const fastify = Fastify({ logger: false })
fastify.get('/', async () => ({ status: 'ok' }))
fastify.addHook('onClose', async () => {
  console.log('Fastify onClose hooks ran')
})

const server = networking.createServer().setHTTP(fastify)
server.on('error', (error: Error) => { console.error(error) })

networking.watchSignals()

networking.closure(async function () {
  await fastify.close()
})

await fastify.listen({ port: 3000, host: '127.0.0.1' })
```

## Why the default server refuses

This is a design decision. The default entrypoint is designed to be used 99% of the time. It is just a simple HTTP
server waiting to be listened to. If `networking.listen` is not called, the server never starts. The idea is that to 
extend this framework, doing so with new wrappers is the best option.

## Watching signals yourself

As seen in previous docs, `networking.createServer()` does not automatically listen to signals. This is a backwards 
compatibility change, one that may be updated in the future, but for now you will need to watch signals yourself.

You can do this by simply calling `networking.watchSignals()` after `networking.createServer()` or the starting 
listen of your server object.

## What the manager owns after attaching

The manager owns the lifecycle of the server's sockets, closing them when the process exits, gracefully where 
possible, allowing in-flight requests to resolve. It also handles the general process lifecycle; when the app has 
run this lifecycle, the process will exit with an exit code. See [Shutdown](./shutdown.md) for more information.
