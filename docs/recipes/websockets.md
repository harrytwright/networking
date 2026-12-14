---
title: WebSockets
group: Recipes
---

A WebSocket server from [`ws`](https://github.com/websockets/ws) sits on top of an HTTP server. Start that server
with `networking.listen()`, then give `ws` the raw server underneath the wrapper.

## Setup

```bash
npm install ws
npm install --save-dev @types/ws
```

## Example

Start with a normal request listener for anything that is not a WebSocket:

{@includeCode ../../examples/websockets/src/index.ts#app}

Then listen, and create the `WebSocketServer` from `server.raw`:

{@includeCode ../../examples/websockets/src/index.ts#listen}

## Shutdown

{@includeCode ../../examples/websockets/src/index.ts#shutdown}

A WebSocket stays open until somebody closes it, so it will never drain on its own. The closure tells each client
the server is going away, with close code `1001`, and then closes the `WebSocketServer`. Without it, clients are
cut off when `closeTimeout` forces the remaining sockets closed.

The full example lives in
[`examples/websockets`](https://github.com/harrytwright/networking/tree/main/examples/websockets).
