---
title: Getting started
group: Guides
---

## Introduction

`@harrytwright/networking` is a type-safe package for Node.js networking that adds lifecycle management to the base 
Node.js networking stack, adding support for cleaning up resources when your application exits. Both TCP and HTTP 
servers are supported.

The stack allows you to hook in your own server framework, such as Express or Fastify, allowing them to be fully managed
by the in-house lifecycle management.

Now when you close your server, the resources and sockets will be cleaned up automatically.

## Install the package

Install the package with npm:

```bash
npm install @harrytwright/networking
```

### Prerequisites

#### Node

Use Node.js 20 or later.

> [!CAUTION]
> Versions 14, 16 and 18 are no longer supported but are built against in the CI to support legacy applications. 
> Use at your own risk.

#### TypeScript

You must enable `esModuleInterop` mode in your tsconfig.json file's `compilerOptions`:

```json5
{
  // ...
  "compilerOptions": {
    // ...
    "esModuleInterop": true
    // ...
  }
  // ...
}
```

## Run your first service

Let's create your first HTTP service.

```typescript
import networking from '@harrytwright/networking'
import type { RequestListener } from 'node:http'

const listener: RequestListener = (request, response) => {
  response.setHeader('content-type', 'application/json')
  response.end(JSON.stringify({ status: 'ok' }))
}

networking.listen(listener, { port: 3200, host: '127.0.0.1' })
  .then(server => {
    console.log(`Listening at http://127.0.0.1:${server.port}`)
  })
  .catch((error: unknown) => {
    console.error(error)
    process.exitCode = 1
  })
```

Open `http://127.0.0.1:3200` and you should see a JSON response with `{ status: 'ok' }`.

> [!NOTE]
> Closing the server releases its resources. The manager runs closures after closing servers, then exits. Pressing 
> Ctrl+C will trigger a shutdown. Read [Shutdown](../concepts/shutdown.md) for signal and timeout behaviour.

## Using Express

This system was designed to be simple and easy to use, allowing `express` to be hooked in with minimal effort, 
and changes to your own code.

```typescript
import express from 'express'
import networking from '@harrytwright/networking'

const app = express()

app.get('/', (req, res) => {
  res.status(200).json({ status: 'ok' })
})

networking.listen(app, { port: 3200, host: '127.0.0.1' })
```

And with that you have linked in Express. Open `http://127.0.0.1:3200` and you should see a JSON response with 
`{ status: 'ok' }`.

## Adding closures

Now you have all this up and running, maybe you have a database package up and running and want to close it down 
when your application exits.

```typescript
import db from './db'

// ...

networking.closure(async () => {
  await db.close()
})
```

## Next steps

Continue with the guides for your service:

- [Shutdown](../concepts/shutdown.md): release resources and control deadlines
- [Logging](../recipes/logging.md): receive log events and process warnings
