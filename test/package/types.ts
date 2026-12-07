import networking, { Networking, TCPServer, HTTPServer, States, Closure } from '../..'
import type { NetworkingOpts, ClosureFunction, Server } from '../..'

const options: NetworkingOpts = { signals: [], shutdownTimeout: 1000 }
const closureFunction: ClosureFunction = function () {}
const server: Server = new HTTPServer()
const httpServer = new HTTPServer()
httpServer.closeTimeout = 1000
const closeTimeout: number = httpServer.closeTimeout
const state: States = networking.States.closed
const defaultInstance: Networking = networking.default

networking.closure(closureFunction)
new networking.Networking(options)
new networking.TCPServer()
new networking.Closure(closureFunction)
new TCPServer()
new Closure(closureFunction)

void [server, state, defaultInstance, closeTimeout]
