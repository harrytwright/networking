---
title: Shutdown
group: Concepts
---

Every server should be able to close gracefully, allowing the server to finish all in-flight requests and properly 
cleaning up after itself. A tidy server is a good server.

So with that we have our built-in signal watcher. It’s a manager that watches signals and calls `shutdown()` when one 
arrives. When a user just has a standard setup, as found in the [getting started](../guides/getting-started.md) guide,
this is armed by default. But by calling `networking.watchSignals()`, you can arm the watcher yourself.

## Choosing and watching signals

By default, the watcher listens to these signals:

- `SIGINT`
- `SIGQUIT`
- `SIGUSR2`
- `SIGTERM`

If you wish to use different signals, you can do so by creating your own networking manager with a custom signal list.

```typescript
import { Networking } from '@harrytwright/networking'

const networking = new Networking({ signals: ['SIGTERM'] })
console.log('Watching', networking.isWatchingSignals)

networking.closure(function () {
  console.log('Cleanup', networking.isWatchingSignals)
})

networking.listen((request, response) => {
  response.end('Ready')
}, { port: 0, host: '127.0.0.1' }).then(() => {
  console.log('PID', process.pid)
  console.log('Watching', networking.isWatchingSignals)
}).catch((error: unknown) => {
  console.error(error)
  process.exitCode = 1
})
```

> [!WARNING]
> Calling `networking.createServer()` does not automatically arm the watcher. This is for backward compatibility.
> To arm the watcher yourself, call `networking.watchSignals()` after `networking.createServer()`. If not called, a 
> warning, with code `NETWORKING_SIGNALS_NOT_WATCHED`, is logged. This is only fired if in development `(NODE_ENV != 
> 'test' | 'production')`.

To check if the signals are armed, you can read `networking.isWatchingSignals`. Calling `networking.listen()` twice does 
not stack handlers, and an argument validation error arms nothing.

## Manual shutdown

If you wish to listen to your own signals, maybe you allow the user to press `Ctrl+C` twice before closing, you can 
do so. The manager offers its own shutdown method, `shutdown(reason)`, which the signal watcher calls under the hood.

```typescript
import { Networking } from '@harrytwright/networking'

const WINDOW_MS = 2000
const networking = new Networking({ signals: ['SIGTERM'] })

let lastSigint = -Infinity

process.on('SIGINT', () => {
  const now = performance.now()
  if (now - lastSigint < WINDOW_MS) {
    networking.shutdown('SIGINT called')
  }
  lastSigint = now
  console.log('\nPress Ctrl+C again to exit.')
})
```

When calling this method, the following happens:

1. Stop the signal watcher and read `estimatedTimeout` once
2. Close registered servers and start pending closures in parallel
3. Call `process.exit()` when cleanup settles or the deadline fires

| Outcome                                                     | Exit code                            |
|-------------------------------------------------------------|--------------------------------------|
| Servers close and every closure passes                      | `0`                                  |
| A closure throws, rejects, calls `done(error)` or times out | `1`                                  |
| A running server fails to close                             | `1`, after closing all other servers |
| The hard deadline fires                                     | `1`                                  |

Shutdown waits for every server and closure to settle, even when one fails, until the deadline. Unstarted and
already-closed wrappers count as closed.

A second call emits `process.emitWarning()` with the message `networking.shutdown` called multiple times and 
starts no further cleanup. The guard belongs to the module, so all `Networking` instances share it. It never resets 
during the process’s lifetime.

## Closing servers without exiting

Maybe you just wish to close the servers without exiting, you can do so, by calling `networking.close()`. This will 
close all registered servers in parallel, but without calling any closures. The signal watcher is still armed too.

Networking skips wrappers without a raw server, including unstarted and already-closed wrappers.
Calling `close()` on a fresh manager or calling it again after closing therefore resolves. If any running server
fails to close, `close()` waits for the rest, then rejects or calls back with an `AggregateError`. The original
errors are in its `errors` array.

## Closures

Closures are a way to add a hook during the shutdown, maybe you need to run a cleanup, handle a database, emit some 
metrics or clean up log rotation. A closure can be synchronous, return a promise or take a callback.

You register cleanup with `networking.closure(fn, timeout)`. Closures start in registration order and run 
concurrently with each other and server closing. A synchronous closure blocks later starts until it returns.

> [!NOTE]
> A callback closure must not also return a promise. When detected at callback completion, mixing them reports 
> `Specify a callback *or* return a Promise; not both.`

The closure’s function parameter has `this` set to the `Closure` instance, not networking. This allows you to read and 
modify the timeout for the closure, with `this.timeout(ms)` to change, or `this.timeout()` to read.

```typescript
import networking from '@harrytwright/networking'

networking.closure(function () {
  console.log('Synchronous cleanup')
})

networking.closure(async function () {
  await Promise.resolve()
  console.log('Promise cleanup')
})

networking.closure(function (done) {
  setImmediate(() => {
    console.log('Callback cleanup')
    done()
  })
})

networking.shutdown()
```

### Removing closures

Each function is registered once. Registering the same function again replaces the earlier registration, including its
timeout.

To remove a closure, pass the same function to `networking.removeClosure(fn)`. As with event listeners, you need to keep
a reference to it, so an inline closure cannot be removed. Removing a function that is not registered does nothing.

```typescript
import networking from '@harrytwright/networking'

const flushMetrics = () => {
  console.log('Flushing metrics')
}

networking.closure(flushMetrics, 2000)
networking.removeClosure(flushMetrics)
```

Once shutdown has started, `removeClosure()` logs a notice and leaves the closure in place.

### Setting closure timeouts

Each closure gets `1000` ms by default. You can pass its timeout as the second `closure()` argument. A timeout of 
`0` disables its timer and elapsed-time check. Any `NaN`, `Infinity` or negative number will throw a `TypeError`.

> [!WARNING]
> A timed-out closure fails, but its work is not cancelled. Process exit can therefore interrupt that work. A 
> synchronous closure cannot be interrupted; after it returns, the elapsed-time check reports failure if it overran 
> its timeout.

A few quirks exist. Changing `this.timeout(ms)` during an asynchronous closure restarts the timer from that call, but 
the completion check still measures elapsed time from the closure’s start against its new timeout. Setting the timeout 
when registering your closure will include it in shutdown’s deadline calculation. However, changing it inside the 
running closure does not move that deadline.

## Setting the shutdown deadline

You can change the default `3000` ms deadline floor through the `shutdownTimeout` property.

We have an `estimatedTimeout` property. This is created based on the longest pending closure, with a buffer of 
`1000` ms. If this is longer than `shutdownTimeout`, it is used as the deadline. This is done to prevent the closing of 
an app before closures have completed. In an ideal world, the closures will happen prior to the original shutdown 
timeout.

```typescript
import networking from '@harrytwright/networking'

networking.closure(function (done) {
  setTimeout(() => {
    console.log('Slow cleanup complete')
    done()
  }, 1500)
}, 2500)

console.log('Deadline', networking.estimatedTimeout)

networking.shutdown()
```

> [!NOTE]
> For the `estimatedTimeout`, closures with timeout `0` and closures that have already finished do not extend it.

When the deadline fires, shutdown logs an error and attempts pending closures that have not started. It then exits 
`1` without waiting for closures already running. A timeout of `0` on a closure does not disable the 
shutdown deadline.

Shutdown exits `1` if server closing remains pending beyond the deadline.
