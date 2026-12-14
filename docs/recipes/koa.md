---
title: Koa
group: Recipes
---

Koa hands you a standard Node.js request listener through `app.callback()`, so it drops straight into
`networking.listen()` with nothing to attach.

## Setup

```bash
npm install koa
npm install --save-dev @types/koa
```

## Example

Build your app as you normally would:

{@includeCode ../../examples/koa/src/index.ts#app}

Then pass `app.callback()` to `networking.listen()` in place of `app.listen()`:

{@includeCode ../../examples/koa/src/index.ts#listen}

## Shutdown

Nothing extra is needed. `networking.listen()` watches the signals, drains open requests and runs your closures. See
[Shutdown](../concepts/shutdown.md) for the details.

The full example lives in [`examples/koa`](https://github.com/harrytwright/networking/tree/main/examples/koa).
