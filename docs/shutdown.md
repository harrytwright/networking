---
title: Shutdown
group: Guides
---

This guide covers how you end the process with cleanup closures and server closing. You’ll also find signal handling rules and the shutdown deadline. See [Servers](./servers.md) for connection closing behaviour.

## Choosing and watching signals

You arm signal watching by calling the manager’s `listen()` with valid arguments. The watcher starts with these signals:

- `SIGINT`
- `SIGQUIT`
- `SIGUSR2`
- `SIGTERM`

Importing the package does not arm signals. Neither does calling `createServer()` or starting a wrapper directly.

You can replace the signal list with `new Networking({ signals: [...] })`. Constructor options are partial: omitted values and `undefined` keep their defaults. See [Getting started](./getting-started.md) for the other constructor options.

Read `isWatchingSignals` to check whether the watcher is armed. It starts as `false`, becomes `true` during manager `listen()` and returns to `false` when shutdown starts. Calling `close()` leaves it `true`. Calling manager `listen()` twice does not stack handlers, and an argument validation error arms nothing.

This program watches only `SIGTERM` and prints its process ID. Stop it by sending `SIGTERM` to that ID with `kill -TERM`. It exits 0 after these messages:

- `Watching false` before listening
- `Watching true` after listening
- `Cleanup false` during shutdown

```javascript
const { Networking } = require('@harrytwright/networking')

const networking = new Networking({ signals: ['SIGTERM'] })
console.log('Watching', networking.isWatchingSignals)
networking.closure(() => {
  console.log('Cleanup', networking.isWatchingSignals)
})
networking.listen((request, response) => {
  response.end('Ready')
}, { port: 0, host: '127.0.0.1' }).then(() => {
  console.log('PID', process.pid)
  console.log('Watching', networking.isWatchingSignals)
}).catch(error => {
  console.error(error)
  process.exitCode = 1
})
```

## Receiving another signal during shutdown

A watched signal calls `shutdown(signal)` and removes the watcher’s process handlers at shutdown’s start. Other process listeners you add stay installed. The watcher no longer intercepts a second signal during cleanup.

Without another process listener for that signal, Node applies its default action. One `SIGTERM` runs a clean shutdown that exits with code `0`. If cleanup is still running, a second `SIGINT` or `SIGTERM` ends the process by that signal rather than through `process.exit()`.

## Shutting down the process

You call `shutdown(reason)` when cleanup should end the process. The reason defaults to `'manual'` and only appears in [Logging](./logging.md). The method returns `undefined`, so you have nothing to await.

Shutdown follows this sequence:

1. Stop the signal watcher and read `estimatedTimeout` once
2. Close registered servers and start pending closures in parallel
3. Call `process.exit()` when cleanup settles or the deadline fires

| Outcome | Exit code |
| --- | --- |
| Servers close and every closure passes | `0` |
| A closure throws, rejects, calls `done(error)` or times out | `1` |
| A running server fails to close | `1`, promptly after the rejection |
| The hard deadline fires | `1` |

When a server closes unsuccessfully, shutdown can exit before pending closures finish. Otherwise, it waits for server closing and closure results until the deadline. Unstarted and already-closed wrappers count as closed.

A second call emits `process.emitWarning()` with the message `` `networking.shutdown` called multiple times `` and starts no further cleanup. The guard belongs to the module, so all `Networking` instances share it. It never resets during the process’s lifetime.

## Closing servers without exiting

You can call `networking.close()` to close all registered servers in parallel without running closures or exiting. It returns a promise, or calls `callback(error)` when you supply a callback. It leaves the signal watcher armed.

The manager skips wrappers without a raw server, including unstarted and already-closed wrappers. Calling `close()` on a fresh manager or calling it again after closing therefore resolves. Errors from closing a running server still reject the promise or reach the callback. [Servers](./servers.md) describes how each wrapper closes its connections.

## Registering cleanup closures

You register cleanup with `networking.closure(fn, timeout)` and receive the manager back for chaining. Closures start in registration order and run concurrently with each other and server closing. A synchronous closure blocks later starts until it returns.

| Function shape | Completion |
| --- | --- |
| No parameters, returns nothing | Returns successfully or throws |
| No parameters, returns a promise | Promise resolves or rejects |
| One or more parameters | Calls `done()` or `done(error)` |

A callback closure must not also return a promise. When detected at callback completion, mixing them reports `Specify a callback *or* return a Promise; not both.` Inside a regular `function`, `this` refers to its `Closure`. Read its timeout with `this.timeout()` or change it with `this.timeout(ms)`; arrow functions keep their lexical `this`. You can also run the exported `Closure` class without a manager.

This program registers all three shapes and calls `shutdown()` without starting a server. It exits 0 after printing these messages in order:

1. `Synchronous cleanup`
2. `Promise cleanup`
3. `Callback cleanup`

```javascript
const networking = require('@harrytwright/networking')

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

## Setting closure timeouts

Each closure gets `1000` ms by default. You can pass its timeout as the second `closure()` argument. A timeout of `0` disables its timer and elapsed-time check. You get `TypeError: closure timeout must be a non-negative finite number` for:

- Negative values
- `NaN`
- Infinite values

A timed-out closure fails, but its work is not cancelled. Process exit can therefore interrupt that work. A synchronous closure cannot be interrupted; after it returns, the elapsed-time check reports failure if it overran its timeout.

Changing `this.timeout(ms)` during an asynchronous closure restarts the timer from that call. The completion check still measures elapsed time from the closure’s start against its new timeout. For example, setting `80` ms after `50` ms schedules the timer for about `130` ms from the start. Completing at `100` ms still fails the elapsed-time check.

Set the timeout when registering your closure to include it in shutdown’s deadline calculation. Changing it inside the running closure does not move that deadline.

This example gives 1500 ms of work a `2500` ms closure timeout. That timeout plus `1000` ms raises the shutdown deadline from the default `3000` ms to `3500` ms. It prints `Deadline 3500`, then `Slow cleanup complete` and exits 0 after about 1.5s.

```javascript
const networking = require('@harrytwright/networking')

networking.closure(done => {
  setTimeout(() => {
    console.log('Slow cleanup complete')
    done()
  }, 1500)
}, 2500)
console.log('Deadline', networking.estimatedTimeout)
networking.shutdown()
```

## Setting the shutdown deadline

You can change the default `3000` ms deadline floor through the mutable `shutdownTimeout` property. This works on the default instance or through `new Networking({ shutdownTimeout })`. Shutdown reads `estimatedTimeout` once before starting closures.

Without eligible closures, `estimatedTimeout` equals `shutdownTimeout`. Otherwise, it takes the larger of `shutdownTimeout` and the longest pending closure timeout plus `1000` ms. Closures with timeout `0` and closures that have already finished do not extend it.

When the deadline fires, shutdown logs an error and attempts pending closures that have not started. It then exits `1` without waiting for closures already running. A timeout of `0` on a closure therefore does not disable the shutdown deadline.

Keep each server’s `closeTimeout` below this deadline. Its default of `2000` ms forces connections closed before the default `3000` ms shutdown deadline. A longer request needs a higher `closeTimeout` and a deadline above it.

Shutdown exits `1` if server closing remains pending beyond the deadline. See [Servers](./servers.md) for connection handling.
