import assert from 'assert'
import { createRequire } from 'module'
import networking, { Networking, TCPServer, HTTPServer, States, Closure } from '../../build/index.js'

const requireCommonJS = createRequire(import.meta.url)

assert.strictEqual(networking, requireCommonJS('../..'))

for (const [name, value] of Object.entries({ Networking, TCPServer, HTTPServer, States, Closure })) {
  assert.notStrictEqual(value, undefined, name)
  assert.strictEqual(value, networking[name], name)
}
