const assert = require('assert')
const networking = require('../..')
const { Networking, TCPServer, HTTPServer, States, Closure } = networking
const servers = require('../../build/server')

assert(networking instanceof Networking)
assert.strictEqual(networking.default, networking)
assert(!Object.keys(networking).includes('default'))

assert.strictEqual(Networking, require('../../build/networking').Networking)
assert.strictEqual(TCPServer, servers.TCPServer)
assert.strictEqual(HTTPServer, servers.HTTPServer)
assert.strictEqual(States, servers.States)
assert.strictEqual(Closure, require('../../build/utils/closure').Closure)
