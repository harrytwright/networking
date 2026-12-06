---
title: Servers
group: Guides
---

This guide covers how you manage HTTP and TCP server lifecycles. You’ll find creation and attachment examples alongside their events and error handling rules. See [Getting started](./getting-started.md) for imports and constructor options.

## Creating and starting servers

You can start the manager’s HTTP server or register additional wrappers with `createServer()`. Calling `networking.listen()` starts `networking.server` and arms signal watching. Calling `createServer()` or a wrapper’s `listen()` does not arm signals.

| Call | Result |
| --- | --- |
| `createServer()` or `createServer('http')` | Registers and returns an unstarted `HTTPServer` |
| `createServer('net')` | Registers and returns an unstarted `TCPServer` |
| `createServer(listener, options)` | Registers a wrapper and returns a promise for it after listening |
| `listen(listener, options)` | Returns a promise for the manager’s HTTP wrapper after listening |

You can omit `options` in the listening forms. To use a callback, pass it after the listener or options. The callback receives `(error, server)` and the call returns `undefined`. Without a callback, you receive a promise for the listening wrapper.

Manager calls detect the listener’s type through `listener.length`. Zero or one declared parameter selects TCP; two or more select HTTP. You can pass an explicit `'http'` or `'net'` after the listener, or after the callback in callback forms. The explicit type checks the detected type rather than overriding it.

The manager’s `listen()` checks for HTTP. Conflicting types throw `TypeError: Unable to process server type`. Invalid listener arguments, such as `createServer({})` or `listen(null)`, throw `TypeError: A listener function must be set`. A rejected argument check does not register another wrapper.

You can pass an Express app directly as the listener because its declared parameters select HTTP. You can also construct standalone wrappers with `new HTTPServer(options)` or `new TCPServer(options)`. Their `listen()` methods bypass manager type detection and do not register them with a manager.

The following program prints an OS-assigned HTTP port, closes the manager’s servers and exits 0. Its signal watcher stays armed after `close()`, but does not keep Node running.

```javascript
const networking = require('@harrytwright/networking')

async function main () {
  const server = await networking.listen((request, response) => {
    response.end('Hello')
  }, { port: 0, host: '127.0.0.1' })
  console.log('HTTP port', server.port)
  await networking.close()
  console.log('HTTP closed')
}

main().catch(error => {
  console.error(error)
  process.exitCode = 1
})
```

## Choosing ports and pipe paths

You pass Node `net.ListenOptions` to select a port or pipe path. With `port: 0`, the wrapper passes `0` to Node and the OS assigns a free port. Read `server.port` after listening succeeds.

Without port or path, you get an unchecked random port (30000 to 39999 inclusive) and a [one-time `DeprecationWarning` (`NETWORKING_DEP_RANDOM_DEFAULT_PORT`)](./logging.md).

TCP normalises `path` through `xpipe.eq()`, which adds the named-pipe prefix on Windows. HTTP passes `path` through unchanged. For TCP pipes, `pipe()` returns the address without the `xpipe` prefix and `pipe(true)` keeps it. Both return `null` for an internet socket.

This callback program prints a TCP port, closes its standalone wrapper and prints `TCP closed`. It exits 0 without accepting a connection.

```javascript
const { TCPServer } = require('@harrytwright/networking')

const server = new TCPServer()
server.listen(socket => {
  socket.end('Hello over TCP')
}, { port: 0, host: '127.0.0.1' }, (error, listeningServer) => {
  if (error) throw error
  console.log('TCP port', listeningServer.port)
  listeningServer.close(closeError => {
    if (closeError) throw closeError
    console.log('TCP closed')
  })
})
```

## Inspecting a wrapper

You can inspect a wrapper throughout its lifecycle. Wait for listening before reading its bound address or port.

| Member | Behaviour |
| --- | --- |
| `id` | Numeric wrapper identifier, increasing across the process |
| `readyState` | String value from `States` |
| `raw` | Node server while present; `null` on a fresh wrapper and after a successful connected close |
| `port` | Bound internet port; `null` without a raw server or for a pipe |
| `address()` | Raw server’s address object, pipe string or `null`; throws without a raw server |
| `getConnections()` | Promise for the raw server’s connection count; rejects without a raw server |
| `getConnections(callback)` | Calls `callback(error, count)` |
| `closeTimeout` | Writable connection grace period, default `2000` ms; `Infinity` disables forced closing |

A raw server can exist before it has an address, including after a failed listen. Reading `port` then throws a `TypeError` because the raw address is `null`. `address()` returns that `null` instead.

## Following states and events

You can listen for state changes using their string names. `HTTPServer.STATES` and `TCPServer.STATES` expose the exported `States` enum. Its values are strings:

- `disconnected`
- `connecting`
- `connected`
- `disconnecting`
- `closed`

Construction sets `disconnected` without emitting an event. Each subsequent state change emits its name with no arguments. A normal listen and close lifecycle emits these events in order:

1. `connecting`, when wrapper listening starts
2. `connected`, when the raw server starts listening
3. `listening`, immediately after `connected`
4. `disconnecting`, when you close the connected wrapper
5. `disconnected`, when the raw server finishes closing
6. `close`, after the wrapper clears `raw`
7. `closed`, after the close callback returns

A close callback observes `disconnected`; an awaited close observes `closed`. A listen failure emits `disconnected` after `connecting`. The wrapper emits `connection` once for each tracked socket, with that socket as its argument. The `error` event receives the error object.

Attaching a raw server skips `connecting`. If it already listens, `setHTTP()` or `setServer()` emits `connected` and `listening` synchronously. Register listeners before attaching to receive those events.

## Handling listen and runtime errors

You receive listen failures through promise rejection or the error-first callback. The promise/callback adapter also emits `error` when the wrapper has an `error` listener. Constructor option `shouldEmitConnectionError` adds a separate emission before that adapter runs.

For an `EADDRINUSE` listen failure, HTTP and TCP behave identically:

| `shouldEmitConnectionError` | With a wrapper `error` listener | Without one |
| --- | --- | --- |
| Unset or `false` | One `error` event, then rejection or callback error | Rejection or callback error only |
| `true` | Two `error` events, then rejection or callback error | An unhandled `error` throws |

Set this option on `new HTTPServer(options)` or `new TCPServer(options)`, rather than in listen options. For servers you start through the wrapper’s `listen()`, later raw errors always forward to the wrapper, so add a wrapper `error` listener to handle them. A raw server’s own error listener does not handle a forwarded wrapper error.

## Attaching an existing server

You can attach an existing Node server instead of giving the wrapper a listener. `setHTTP()` accepts an `http.Server` or an object whose `server` property contains one. `setServer()` accepts a `net.Server` or an object whose `server` property contains one. Both methods return the wrapper and leave signal watching unarmed.

Your wrapper must have no raw server and remain `disconnected`. Otherwise, both methods throw ``Cannot call `setHTTP()` on a server that is already running.`` Invalid objects throw `` Must call `setServer` with a valid `http.Server` `` or the corresponding `net.Server` message.

An attached server keeps its existing listeners, including your raw `error` listeners after listening starts. Each newly tracked socket emits one wrapper `connection` event. If you attach after listening, the wrapper becomes `connected` and warns that earlier sockets are untracked. Calling the wrapper’s `close()` closes that server.

The second argument, `emitErrors`, defaults to `true` and controls forwarding according to when you attach. [Issue #35](https://github.com/harrytwright/networking/issues/35) tracks this behaviour.

| Attachment order | Error forwarding |
| --- | --- |
| Attach before listening | `emitErrors` governs until listening; afterwards, the wrapper always forwards errors |
| Attach while already listening | `emitErrors` governs throughout |

A forwarded error throws if the wrapper has no `error` listener. Passing `false` before listening therefore does not remove your need for that listener afterwards.

## Attaching Fastify and closing its hooks

You can attach a Fastify instance before calling its own `listen()`. This program uses Fastify 5.12.8 and prints its bound port. After closing the Node server through the manager, it calls `fastify.close()` to run Fastify’s closing hooks. It prints `Fastify hook` followed by `Wrapper closed` and exits 0.

```javascript
const Fastify = require('fastify')
const networking = require('@harrytwright/networking')

async function main () {
  const fastify = Fastify({ logger: false })
  fastify.get('/', async () => ({ service: 'fastify' }))
  fastify.addHook('onClose', async () => console.log('Fastify hook'))
  const server = networking.server.setHTTP(fastify)
  server.on('error', error => console.error(error))
  await fastify.listen({ port: 0, host: '127.0.0.1' })
  console.log('Fastify port', server.port)
  await networking.close()
  await fastify.close()
  console.log('Wrapper', server.readyState)
}

main().catch(error => {
  console.error(error)
  process.exitCode = 1
})
```

Closing through `fastify.close()` alone stops its server but leaves the wrapper’s state at `connected` and retains `raw`. Use the sequence above when you need both wrapper state and Fastify hooks to finish. Attachment does not arm the manager’s signal watcher.

## Closing connections gracefully

You can await `server.close()` or pass an error-first callback. HTTP stops accepting connections and lets in-flight responses finish. Responses receive `connection: close` if their headers have not gone out. If headers already went out, the socket closes after the response finishes.

HTTP closes idle keep-alive connections at once, so they do not hold `close()` open.

After `closeTimeout`, the wrapper destroys connections that remain open. The default is `2000` ms; set `Infinity` to disable that force.

This program starts closing while a request waits for its response. After about 100 ms, it prints the response body and its `connection` header as `Finished close`, then `HTTP closed` and exits 0. The response completes before the close promise finishes.

```javascript
const http = require('http')
const networking = require('@harrytwright/networking')

async function main () {
  const server = networking.createServer()
  let closing
  await server.listen((request, response) => {
    setTimeout(() => response.end('Finished'), 100)
    closing = server.close()
  }, { port: 0, host: '127.0.0.1' })
  await new Promise((resolve, reject) => {
    http.get({ host: '127.0.0.1', port: server.port }, response => {
      response.on('data', data => {
        console.log(data.toString(), response.headers.connection)
      })
      response.on('end', resolve)
      response.on('error', reject)
    }).on('error', reject)
  })
  await closing
  console.log('HTTP closed')
}

main().catch(error => { console.error(error); process.exitCode = 1 })
```

TCP stops accepting connections and calls `end()` on each tracked socket. It destroys sockets still open after `closeTimeout`. Both wrappers destroy newly arriving connections after close starts.

Calling a wrapper’s `close()` without a raw server rejects with `Server is not running`. This includes wrappers that never listened and wrappers you already closed. The manager’s `close()` skips these wrappers; see [Shutdown](./shutdown.md) for manager cleanup and process exit.

Calling `close()` while `connecting` waits for listening to succeed or fail. A closed wrapper can listen again, but it destroys new connections. Create a new wrapper when you need to serve again.

Keep `closeTimeout` below the shutdown deadline so forced socket closure can finish first. For slow requests, raise both the connection grace period and the deadline. [Shutdown](./shutdown.md) explains how `shutdownTimeout` and closure timeouts determine that deadline.
