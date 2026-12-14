---
title: Framework compatibility
group: Recipes
---

`networking` works with anything that gives it one of two things: a Node.js request listener, or a real
`http.Server` or `net.Server` to attach to.

## Tested frameworks

These run in CI, either in the test suite or as a
[runnable example](https://github.com/harrytwright/networking/tree/main/examples).

| Framework | How it connects                                          | Recipe                                          |
|-----------|----------------------------------------------------------|-------------------------------------------------|
| Express   | `networking.listen(app)`                                 | [Getting started](../guides/getting-started.md) |
| Koa       | `networking.listen(app.callback())`                      | [Koa](./koa.md)                                 |
| Hono      | `networking.listen(getRequestListener(app.fetch))`       | [Hono](./hono.md)                               |
| Fastify   | `networking.createServer().setHTTP(fastify)`             | [Fastify](./fastify.md)                         |
| ws        | `new WebSocketServer({ server: server.raw })`            | [WebSockets](./websockets.md)                   |

## Untested frameworks

Anything that follows the same two shapes should work, but we have not run it:

- **Request listeners:** frameworks that give you a `(request, response)` function, in the way Express and Koa do.
- **Exposed servers:** frameworks that build their own `http.Server` and expose it, in the way Fastify does.

NestJS falls into this group, and has its own shutdown story. See
[Comparison with NestJS](./comparison-with-nestjs.md).

## Frameworks that do not work

`networking` tracks the sockets of a Node.js server, so it has nothing to hold on to when there isn’t one:

- Servers from other runtimes, such as `Bun.serve()` and `Deno.serve()`
- Servers that are not a Node.js `http.Server`, such as uWebSockets.js, which runs its own C++ server

## Checking a framework yourself

The smoke test that covers the examples takes any folder under `examples/`. Add your framework as
`examples/<framework>`, following one of the existing ones, then run:

```bash
bash ./scripts/smoke-test <framework>
```

It starts the example, requests `/`, sends `SIGTERM` and checks the closure ran and the process exited with
code `0`.
