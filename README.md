# @harrytwright/networking

![Node.js CI](https://github.com/harrytwright/networking/workflows/Node.js%20CI/badge.svg)

`@harrytwright/networking` is a type-safe package for Node.js networking that adds lifecycle management to the base
Node.js networking stack, adding support for cleaning up resources when your application exits. Both TCP and HTTP
servers are supported.

The stack allows you to hook in your own server framework, such as Express or Fastify, allowing them to be fully managed
by the in-house lifecycle management.

Now when you close your server, the resources and sockets will be cleaned up automatically.

## Install

Install the package with npm:

```bash
npm install @harrytwright/networking
```

> [!CAUTION]
> The package is only supported on Node.js 20 and later. Versions 14, 16 and 18 are no longer supported but are 
> built against in the CI to support legacy applications. Use at your own risk.

The `lts` dist-tag points to `0.0.1-lts.7`, an older release for Node 10 and later. Its API differs, and these docs 
do not cover it.

## Start a server

Use the default instance to start an HTTP server and register your cleanup:

```typescript
import express from 'express'
import networking from '@harrytwright/networking'

const app = express()
app.get('/', (request, response) => response.json({ status: 'ok' }))

networking.closure(async () => {
  console.log('Releasing application resources')
})

networking.listen(app, { port: 3000 })
  .then(server => console.log('Listening on port', server.port))
```

`listen()` starts its HTTP server and starts watching for shutdown signals. On `SIGTERM`, `SIGINT`, `SIGQUIT` or 
`SIGUSR2` it closes the servers, runs the registered closures and exits with code 0 when they succeed.

No framework is a dependency, so install them yourself. Any `(request, response)` listener works in place of one. The 
[Getting started guide](https://harrytwright.github.io/networking/documents/Getting_started.html) covers the next steps.

## Import the package

Every import form returns the same default instance, and each class is also a named export.

The package uses CommonJS. The import forms below share the same default instance and class values.

### CommonJS

`require` returns the instance with the classes attached, so you can destructure them from it. Its `.default` property
refers to that same instance.

```javascript
const networking = require('@harrytwright/networking')
const { Networking } = networking
```

### ECMAScript modules

Save this ECMAScript module (ESM) sample with an `.mjs` extension. Default and named imports work together.

```javascript
import networking, { Networking, TCPServer } from '@harrytwright/networking'
```

### TypeScript

The declarations support named class imports and namespace types on the default import.

```typescript
import networking, { Networking, HTTPServer } from '@harrytwright/networking'
import type { ClosureFunction } from '@harrytwright/networking'
```

The package ships its own type declarations.

## Documentation

Use these guides and references to explore the package:

- [Getting started](https://harrytwright.github.io/networking/documents/Getting_started.html): installation, your first server.
- [Shutdown](https://harrytwright.github.io/networking/documents/Shutdown.html): signals, `shutdown()` and exit codes, `close()`, closures and their timeouts
- [Logging](https://harrytwright.github.io/networking/documents/Logging.html): the `process` events named `log` that the package emits and how you listen to them
- [API reference](https://harrytwright.github.io/networking/modules.html): classes, methods and types
- [Changelog](https://harrytwright.github.io/networking/documents/Changelog.html): release history and changes
