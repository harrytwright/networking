# @harrytwright/networking

![Node.js CI](https://github.com/harrytwright/networking/workflows/Node.js%20CI/badge.svg)

`@harrytwright/networking` wraps Node HTTP (`http.Server`) and TCP (`net.Server`) servers and tracks their sockets. It closes servers on shutdown signals and runs your cleanup functions, called closures, before the process exits.

## Install

Install the package with npm:

```bash
npm install @harrytwright/networking
```

You need Node 20 or later. CI runs the tests on Node 20, 22 and 24. On Node 14, 16 and 18 it only checks that the built package loads, so treat those versions as untested.

The `lts` dist-tag points to `0.0.1-lts.7`, an older release for Node 10 and later. Its API differs and these docs do not cover it.

## Start a server

Use the default instance to start an HTTP server and register your cleanup:

```javascript
const express = require('express')
const networking = require('@harrytwright/networking')

const app = express()
app.get('/', (request, response) => response.json({ status: 'ok' }))

networking.closure(async () => {
  console.log('Releasing application resources')
})

networking.listen(app, { port: 3000 })
  .then(server => console.log('Listening on port', server.port))
```

The package exports a ready-made instance. `listen()` starts its HTTP server and starts watching for shutdown signals. On `SIGTERM`, `SIGINT`, `SIGQUIT` or `SIGUSR2` it closes the servers, runs the registered closures and exits with code 0 when they succeed.

Express is not a dependency, so install it yourself. Any `(request, response)` listener works in its place. The [Getting started guide](https://harrytwright.github.io/networking/documents/Getting_started.html) covers the next steps.

## Import the package

Every import form returns the same default instance, and each class is also a named export.

Use CommonJS:

```javascript
const networking = require('@harrytwright/networking')
const { Networking, HTTPServer, TCPServer, States, Closure } = networking
```

Use ES modules:

```javascript
import networking, { Networking, HTTPServer } from '@harrytwright/networking'
```

Use TypeScript:

```typescript
import networking, { Networking } from '@harrytwright/networking'
import type { NetworkingOpts, ClosureFunction } from '@harrytwright/networking'
```

The default import works with or without `esModuleInterop`. The package ships its own type declarations, so you need no `@types` package.

## Documentation

Use these guides and references to explore the package:

- [Getting started](https://harrytwright.github.io/networking/documents/Getting_started.html): installation, your first server, the default instance versus `new Networking()`, imports and constructor options
- [Servers](https://harrytwright.github.io/networking/documents/Servers.html): creating and listening, port 0, states and events, error options, attaching an existing server such as Express or Fastify and how servers close
- [Shutdown](https://harrytwright.github.io/networking/documents/Shutdown.html): signals, `shutdown()` and exit codes, `close()`, closures and their timeouts
- [Logging](https://harrytwright.github.io/networking/documents/Logging.html): the `process` events named `log` that the package emits and how you listen to them
- [API reference](https://harrytwright.github.io/networking/modules.html): classes, methods and types
- [Changelog](https://harrytwright.github.io/networking/documents/Changelog.html): release history and changes
