---
title: Comparison with NestJS
group: Recipes
---

NestJS and `networking` are not the same thing, but they do offer some similar things. If you already use NestJS,
you most likely do not need this package.

## What NestJS already offers

NestJS has shutdown handling built in. Calling `app.enableShutdownHooks()` makes it listen for signals, and your
providers can then implement lifecycle hooks such as `onModuleDestroy()`, `beforeApplicationShutdown()` and
`onApplicationShutdown()` to clean up.

## Where the two overlap

| Need                         | NestJS                              | `networking`                    |
|------------------------------|-------------------------------------|---------------------------------|
| React to signals             | `app.enableShutdownHooks()`         | `networking.listen()`           |
| Run cleanup on the way out   | Lifecycle hooks on providers        | `networking.closure()`          |
| Stop the server              | `app.close()`                       | `networking.close()`            |

## Where they differ

- **Scope:** NestJS is a full application framework with modules and dependency injection. `networking` only
  manages servers and their shutdown, and leaves the rest of your application alone.
- **Framework:** NestJS shutdown belongs to NestJS. `networking` works with whichever framework hands it a listener
  or a server.
- **Deadline:** `networking` shuts down against a deadline and always ends the process, with an exit code that
  says whether cleanup worked. NestJS’s `app.close()` runs its hooks and closes the server, but
  leaves ending the process to you. See [Shutdown](../concepts/shutdown.md).

## Which to choose

If your service is a NestJS application, use what NestJS gives you. If it is built on Express, Koa, Hono, Fastify
or plain Node.js, `networking` gives you the same kind of clean exit without adopting a framework.

We have not tested the two together.
