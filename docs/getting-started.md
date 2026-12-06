---
title: Getting started
group: Guides
---

Start an HTTP service with `@harrytwright/networking`, choose a manager and import its classes and types. This guide uses Node’s HTTP request listener, so you don’t need a web framework.

## Install the package

Install the package with npm:

```bash
npm install @harrytwright/networking
```

Use Node.js 20 or later, as required by `engines.node`. CI runs the build, tests and package checks on Node 20, 22 and 24 across Linux, macOS and Windows. A separate Linux job only checks that the built package loads with `require` on Node 14, 16 and 18.

## Run your first service

Save this sample as `server.cjs` and run `node server.cjs`. It serves a JSON response and registers a closure, a function that runs during shutdown.

```javascript
const networking = require('@harrytwright/networking')

const listener = (request, response) => {
  response.setHeader('content-type', 'application/json')
  response.end(JSON.stringify({ status: 'ok' }))
}

networking.closure(() => {
  console.log('Releasing application resources')
})

networking.listen(listener, { port: 3200, host: '127.0.0.1' })
  .then(server => {
    console.log(`Listening at http://127.0.0.1:${server.port}`)
  })
  .catch(error => {
    console.error(error)
    process.exitCode = 1
  })
```

Open `http://127.0.0.1:3200` after the promise resolves and prints the port. Press Ctrl+C to trigger shutdown: the manager closes its servers, runs closures and exits. Read [Shutdown](./shutdown.md) for signal and timeout behaviour.

For `createServer`, additional servers, Express and Fastify, read [Servers](./servers.md).

## Choose a manager

The default export is a ready-made `Networking` instance created with the default options. Use it for a single service that shares one set of servers and cleanup functions.

Use `new Networking(options)` for separate server and closure collections, custom signals or different shutdown timeouts. Separate instances also let tests keep their registered resources apart. Read [Shutdown](./shutdown.md) for process-wide exit behaviour.

## Import the instance and classes

The package uses CommonJS. The import forms below share the same default instance and class values.

### CommonJS

`require` returns the instance with the classes attached, so you can destructure them from it. Its `.default` property refers to that same instance; this sample prints `true` twice.

```javascript
const networking = require('@harrytwright/networking')
const { Networking } = networking

console.log(networking instanceof Networking)
console.log(networking.default === networking)
```

### ECMAScript modules

Save this ECMAScript module (ESM) sample with an `.mjs` extension. Default and named imports work together; both comparisons print `true`.

```javascript
import networking, { Networking, TCPServer } from '@harrytwright/networking'

console.log(networking instanceof Networking)
console.log(TCPServer === networking.TCPServer)
```

The attached values have these purposes:

| Export | Purpose |
| --- | --- |
| `Networking` | Creates a manager with its own servers and closures |
| `HTTPServer` | Wraps a Node HTTP server |
| `TCPServer` | Wraps a Node TCP server |
| `States` | Names the server lifecycle states with string enum values |
| `Closure` | Wraps a cleanup function and its timeout |

### TypeScript

The declarations support named class imports and namespace types on the default import. This sample prints `5000 disconnected` without starting a server.

```typescript
import networking, { Networking, HTTPServer } from '@harrytwright/networking'

const options: networking.NetworkingOpts = {
  signals: [],
  shutdownTimeout: 5000
}
const manager: networking.Networking = new Networking(options)
const cleanup: networking.ClosureFunction = () => {
  console.log('Releasing application resources')
}
const server: networking.Server = new HTTPServer()

manager.closure(cleanup)
console.log(manager.shutdownTimeout, server.readyState)
```

Enable `esModuleInterop: true` to use the default import’s namespace types in this sample. The sample type-checks with `module: "commonjs"` and `moduleResolution: "node"`, or with both options set to `"node16"`.

Use `import networking = require('@harrytwright/networking')` instead to access namespace types without `esModuleInterop`. The namespace includes types for all five values in the table, plus the type-only `NetworkingOpts`, `ClosureFunction` and `Server` members. Type-only members don’t exist as runtime properties.

## Set constructor options

`new Networking(options)` accepts either option independently. Omitted properties and properties set to `undefined` use the defaults below, including when you pass an empty object. The default instance uses both defaults.

| Option | Default | Meaning |
| --- | --- | --- |
| `signals` | `['SIGINT', 'SIGQUIT', 'SIGUSR2', 'SIGTERM']` | Signals that trigger shutdown after the manager’s `listen()` starts watching; `[]` disables signal subscriptions |
| `shutdownTimeout` | `3000` ms | Base shutdown deadline; pending closure timeouts can extend it |

Read [Shutdown](./shutdown.md) for deadline calculations and signal handling.

## Next steps

Continue with the guides for your service:

- [Servers](./servers.md): create and attach servers
- [Shutdown](./shutdown.md): release resources and control deadlines
- [Logging](./logging.md): receive log events and process warnings
