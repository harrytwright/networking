---
title: Hono
group: Recipes
---

Hono speaks the Fetch API and not Node.js’s `(request, response)`. The `@hono/node-server` adapter bridges the two
with `getRequestListener()`, which gives you a listener `networking.listen()` can take.

## Setup

```bash
npm install hono @hono/node-server
```

## Example

Build your app as you normally would:

{@includeCode ../../examples/hono/src/index.ts#app}

Then wrap `app.fetch` and pass it to `networking.listen()`:

{@includeCode ../../examples/hono/src/index.ts#listen}

> [!NOTE]
> Use `getRequestListener()` and not the adapter’s `serve()`. `serve()` creates and starts its own server, which
> leaves nothing for `networking` to manage.

## Shutdown

Nothing extra is needed. `networking.listen()` watches the signals, drains open requests and runs your closures. See
[Shutdown](../concepts/shutdown.md) for the details.

The full example lives in [`examples/hono`](https://github.com/harrytwright/networking/tree/main/examples/hono).
