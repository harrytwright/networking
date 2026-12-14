---
title: Logging
group: Recipes
---

It is possible to receive log events from `@harrytwright/networking` and send them to your application’s logger.

## Receive log events

The package prints no output itself. It follows the convention of `@harrytwright/logger` without needing it as a 
dependency. All log events are emitted to the `process` object, via the `log` event. The arguments passed to the 
listener are `(level, namespace, ...args)`.

All of `@harrytwright/logger` log levels may be used; however, as of right now only the following are used:

- `verbose`: diagnostic details
- `notice`: shutdown progress
- `warn`: signals and cautions
- `error`: failures

> See [the logger documentation](https://github.com/harrytwright/logger) for more information.

The arguments come in three shapes:

- `(level, namespace, error)`: an `Error` object
- `(level, namespace, context, format, ...values)`: a context object followed by a format string and values
- `(level, namespace, format, ...values)`: a format string and values

> The emitter forwards arguments unchanged. Format strings use `util.format` placeholders, including `%s` and `%d`; 
> your listener formats them.

An example listener:

```typescript
import { format } from 'node:util'

const visibleLevels = new Set(['warn', 'error'])

process.on('log', (level: string, namespace: string, ...args: unknown[]) => {
  if (!visibleLevels.has(level)) return

  const context = typeof args[0] === 'object' && !(args[0] instanceof Error)
    ? args.shift()
    : undefined

  // [warn] networking:shutdown: shutdown caused by: logging example
  console.error(`[${level}] ${namespace}: ${format(...args)}`, context ?? '')
})
```

## Using @harrytwright/logger

We recommend using the `@harrytwright/logger`, which gives a simple plug and play experience. Other logging 
libraries may work, but they may not support the same format we offer and might need a bit of 
configuration in the callback.

### Installing `@harrytwright/logger`

```bash
npm install @harrytwright/logger
```

### Using

```typescript
import logger from '@harrytwright/logger'
import type { LogLevels } from '@harrytwright/logger'

process.on('log', (level: LogLevels, namespace: string, ...args: unknown[]) => {
  logger[level](namespace, ...args)
})
```

### Filtering logs

To filter logs, you can set the level for the logger throughout the application.

```typescript
import logger from '@harrytwright/logger'

logger.level = ...
```

> [!CAUTION]
> If you are in a testing environment - `NODE_ENV` is `test` or `testing` - `@harrytwright/logger` suppresses output. 
> The Networking still emits the events, so if you wish to see the logs you will need to add a listener to the 
> `log` event.
