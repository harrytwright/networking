import networking, { Networking, Closure } from '../../build/index.js'
import type { ClosureFunction } from '../../build/index.js'

const closureFunction: ClosureFunction = function () {}
const defaultInstance: Networking = networking.default

networking.closure(closureFunction)
new networking.TCPServer()
new Closure(closureFunction)

void defaultInstance
