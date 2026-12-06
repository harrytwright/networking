---
title: Logging
group: Guides
---

Receive log events from `@harrytwright/networking` and send them to your application’s logger. This guide lists the log messages your service can receive and explains the separate Node process warnings.

## Receive log events

The package prints no log output itself. Its logging helpers call `process.emit('log', level, namespace, ...args)`, so your listener receives `(level, namespace, ...args)`. Without a listener, these log events produce no output.

The helpers accept three argument shapes, with the namespace first:

- `(namespace, error)`: an `Error` object
- `(namespace, context, format, ...values)`: a context object followed by a format string and values
- `(namespace, format, ...values)`: a format string and values

The emitter forwards arguments unchanged. Format strings use `util.format` placeholders, including `%s` and `%d`; your listener formats them.

This handler prints only `warn` and `error` events to standard error. It separates context objects from format arguments and preserves `Error` objects for `util.format`.

```javascript
const { format } = require('node:util')
const networking = require('@harrytwright/networking')
const visibleLevels = new Set(['warn', 'error'])

process.on('log', (level, namespace, ...args) => {
  if (!visibleLevels.has(level)) return

  const context = typeof args[0] === 'object' && !(args[0] instanceof Error)
    ? args.shift()
    : undefined

  console.error(`[${level}] ${namespace}: ${format(...args)}`, context ?? '')
})

networking.shutdown('logging example')
```

The sample prints `[warn] networking:shutdown: shutdown caused by: logging example` and exits. For the shutdown sequence, read [Shutdown](./shutdown.md).

## Forward events to @harrytwright/logger

Install `@harrytwright/logger` if you want its formatting and level filtering:

```bash
npm install @harrytwright/logger
```

Its CommonJS export is a `Log` instance with a method for each level. Forward the event to `logger[level](namespace, ...args)` to preserve context objects, errors and format values.

```javascript
const networking = require('@harrytwright/networking')
const logger = require('@harrytwright/logger')

process.on('log', (level, namespace, ...args) => {
  logger[level](namespace, ...args)
})

async function main () {
  await networking.listen((request, response) => response.end('ok'), {
    port: 0
  })
  await networking.close()
  networking.shutdown('logging example')
}

main().catch(error => {
  console.error(error)
  process.exitCode = 1
})
```

In development, this sample prints the `http-server:doClose` message and the shutdown messages to standard error. The logger defaults to level `silly` outside production and `info` when `NODE_ENV=production`. Production output uses one JSON object per line, so its default threshold excludes the `verbose` close message.

The logger suppresses output when `NODE_ENV` is `test` or `testing`. Networking still emits the events in those environments.

## Identify emitted messages

Networking emits these levels without filtering:

- `verbose`: diagnostic details
- `notice`: shutdown progress
- `warn`: signals and cautions
- `error`: failures

In this table, arguments follow the namespace and retain the original format strings. The `sever:onError` namespace includes the spelling used by the code.

| Level | Namespace | Arguments | When it fires |
| --- | --- | --- | --- |
| `warn` | `signal-watcher:listen` | `{ signal }, 'signal received: %s', signal` | A watched process signal reaches the signal watcher |
| `warn` | `networking:onSignal` | `{ signal }, 'Handling %s', signal` | The manager handles the signal forwarded by its watcher |
| `warn` | `networking:shutdown` | `'shutdown caused by: %s', reason` | Every `shutdown()` call, including repeated calls; an empty or omitted reason becomes `'manual'` |
| `verbose` | `networking:shutdown` | `` 'this will cause `process.exit` to be called' `` | Every `shutdown()` call, before the repeated-call check |
| `verbose` | `networking:shutdown` | `` 'if you wish to close without exit, use `.close()`' `` | Every `shutdown()` call, before the repeated-call check |
| `notice` | `networking:shutdown` | `'Shutting down :('` | Shutdown passes the repeated-call check and stops watching signals |
| `verbose` | `networking:shutdown:closure` | `{ queue: closures.length }, 'calling shutdown queue: %d', closures.length` | Each closure pass, including the deadline pass; the queue includes closures that haven’t finished |
| `error` | `networking:shutdown:timeout` | `{ timeout }, 'could not shutdown connections in time (%d)', timeout` | The estimated shutdown deadline expires |
| `error` | `networking:shutdown:timeout` | `err.reason` | A closure rejects in the deadline-triggered closure pass |
| `error` | `networking:shutdown` | `{ closures: errored }, '%d closures failed', errored.length` | The normal shutdown pass receives rejected closure results |
| `error` | `networking:shutdown` | `'failure on exit: %s', err.message` | The combined server-close and closure operation rejects |
| `notice` | `networking:shutdown` | `'i guess this is the end...'` | The normal shutdown promise chain completes, including its failure handler |
| `warn` | `server:setRawServer` | `{}, 'The server was already listening when attached, so the wrapper treats it as connected at once. Sockets accepted before attaching are not tracked and may not close gracefully.'` | You attach a raw server that’s already listening |
| `warn` | `sever:onError` | `error` | A wrapper-created server fails to listen, or an attached server’s error handler runs |
| `verbose` | `server:doClose` | `{ sockets: this.sockets.size }, 'Attempting to close %s sockets', this.sockets.size` | A connected TCP server starts closing |
| `verbose` | `http-server:doClose` | `{ sockets: this.sockets.size }, 'Attempting to close %s sockets', this.sockets.size` | A connected HTTP server starts closing |

For `sever:onError`, attachment timing matters. Attaching before listening logs errors until the raw server starts listening; attaching an already-listening server retains this logging handler. The log fires regardless of the error-forwarding option. Wrapper-created servers forward errors after listening without this log.

## Handle process warnings

The random-port deprecation warning uses `process.emitWarning`, not the `log` event. Node emits it as a `DeprecationWarning` with code `NETWORKING_DEP_RANDOM_DEFAULT_PORT` at most once per process. It fires when a server’s `listen()` receives neither a port nor a path.

Node prints this warning to standard error by default. Start Node with `--no-deprecation` to hide it, or register a `warning` listener before starting servers to handle it in your application. Adding a listener doesn’t suppress Node’s default output.

```javascript
process.on('warning', warning => {
  if (warning.code === 'NETWORKING_DEP_RANDOM_DEFAULT_PORT') {
    console.error(`${warning.name} [${warning.code}]: ${warning.message}`)
  }
})
```

This listener prints the warning’s type, code and message when the warning occurs. Pass a port to avoid it, or use `{ port: 0 }` for a port assigned by the operating system. Read [Servers](./servers.md) for port behaviour.

Calling `shutdown()` again after shutdown has begun emits another process warning: `` `networking.shutdown` called multiple times ``. This warning uses Node’s default `Warning` type with no code. The guard applies across manager instances; the repeated call still emits its initial shutdown log messages.
