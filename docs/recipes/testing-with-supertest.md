---
title: Testing with supertest
group: Recipes
---

[supertest](https://github.com/forwardemail/supertest) makes requests against an HTTP server from inside your
tests. It works with `networking` through the raw server under the wrapper.

## Setup

```bash
npm install --save-dev supertest @types/supertest
```

## Testing a handler

If you only want to test your routes, you do not need `networking` at all. Give supertest the app:

```typescript
import request from 'supertest'
import { app } from './app'

test('responds with ok', async () => {
  const response = await request(app).get('/').expect(200)

  expect(response.body).toEqual({ status: 'ok' })
})
```

## Testing a running server

To test the service the way it runs, start it with `networking.listen()` and pass `server.raw` to supertest. Port
`0` asks the system for a free port, which keeps test files from colliding.

```typescript
import request from 'supertest'
import { Networking } from '@harrytwright/networking'
import type { HTTPServer } from '@harrytwright/networking'
import { app } from './app'

const networking = new Networking()
let server: HTTPServer

beforeAll(async () => {
  server = await networking.listen(app, { port: 0, host: '127.0.0.1' })
})

afterAll(async () => {
  await networking.close()
})

test('responds with ok', async () => {
  const response = await request(server.raw!).get('/').expect(200)

  expect(response.body).toEqual({ status: 'ok' })
})
```

## Cleaning up between tests

Use `networking.close()` and not `networking.shutdown()`. `close()` stops the servers and returns to your test
runner, while `shutdown()` ends with `process.exit()` and takes the runner with it.
