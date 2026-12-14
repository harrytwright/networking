---
title: Fastify
group: Recipes
---

Fastify creates and owns its own `http.Server`, so there is no listener to hand over. You attach Fastify to a
wrapper and let Fastify do the listening. [Attaching servers](../concepts/attaching-servers.md) covers why.

## Setup

```bash
npm install fastify
```

## Example

Build your app as you normally would:

{@includeCode ../../examples/fastify/src/index.ts#app}

Then attach it to a new wrapper and watch the signals:

{@includeCode ../../examples/fastify/src/index.ts#attach}

And let Fastify do the listening:

{@includeCode ../../examples/fastify/src/index.ts#listen}

## Shutdown

{@includeCode ../../examples/fastify/src/index.ts#shutdown}

Two things differ from a plain listener:

- **Signals:** an attached server does not watch signals for you, so call `networking.watchSignals()`.
- **`onClose` hooks:** shutdown closes the attached server, but Fastify’s `onClose` hooks only run through
  `fastify.close()`. The second closure waits for the wrapper to finish draining and then calls it, with a timeout
  long enough to outlast `closeTimeout`.

If you have no `onClose` hooks or plugins that rely on them, you can drop that closure.

The full example lives in [`examples/fastify`](https://github.com/harrytwright/networking/tree/main/examples/fastify).
