import type { IncomingMessage, ServerResponse } from 'node:http'
import { WebSocketServer } from 'ws'
import networking from '@harrytwright/networking'

const port = Number(process.env.PORT ?? 3000)

function handleRequest (request: IncomingMessage, response: ServerResponse) {
  response.setHeader('content-type', 'application/json')
  response.end(JSON.stringify({ status: 'ok' }))
}

// #region websockets
const goingAwayCode = 1001

let webSocketServer: WebSocketServer | undefined

networking.closure(() => {
  for (const client of webSocketServer?.clients ?? []) {
    client.close(goingAwayCode, 'Server shutting down')
  }
  webSocketServer?.close()
  console.log('Closure ran')
})

const server = await networking.listen(handleRequest, { port, host: '127.0.0.1' })
webSocketServer = new WebSocketServer({ server: server.raw! })
webSocketServer.on('connection', (socket) => {
  socket.on('message', (message) => socket.send(message))
})
console.log(`Listening on port ${port}`)
// #endregion
