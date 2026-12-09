#!/usr/bin/env bash
# Opens a WebSocket, sends SIGTERM to the example while the socket is open,
# then checks the server closed the socket and the process exited.
set -euo pipefail

node --input-type=module - "$PORT" "$PID" <<'NODE'
import assert from 'node:assert'
import { WebSocket } from 'ws'

const [port, pid] = process.argv.slice(2).map(Number)
const exitTimeoutMs = 10000

const response = await fetch(`http://127.0.0.1:${port}/`, { signal: AbortSignal.timeout(10000) })
const body = await response.text()
assert.strictEqual(response.status, 200, `GET / returned ${response.status}: ${body}`)
assert.match(response.headers.get('content-type') ?? '', /application\/json/, 'GET / did not return JSON')
assert.deepStrictEqual(JSON.parse(body), { status: 'ok' })
console.log(`GET / returned ${body}`)

const socket = new WebSocket(`ws://127.0.0.1:${port}/`)
await new Promise((resolve, reject) => {
  socket.once('open', resolve)
  socket.once('error', reject)
})
const echoed = new Promise((resolve) => socket.once('message', (data) => resolve(data.toString())))
socket.send('ping')
assert.strictEqual(await echoed, 'ping', 'the WebSocket did not echo')
console.log('WebSocket open and echoing')

const closed = new Promise((resolve) => {
  socket.once('close', (code, reason) => resolve({ code, reason: reason.toString() }))
})
const signalledAt = performance.now()
process.kill(pid, 'SIGTERM')
console.log(`Sent SIGTERM to PID ${pid}`)

const { code, reason } = await closed
const closedAfterMs = Math.round(performance.now() - signalledAt)
console.log(`Socket closed with code ${code} (${reason || 'no reason'}) after ${closedAfterMs} ms`)

function isRunning () {
  try {
    process.kill(pid, 0)
    return true
  } catch {
    return false
  }
}

while (isRunning()) {
  assert.ok(performance.now() - signalledAt < exitTimeoutMs, `PID ${pid} still running ${exitTimeoutMs} ms after SIGTERM`)
  await new Promise((resolve) => setTimeout(resolve, 20))
}
console.log(`Process exited ${Math.round(performance.now() - signalledAt)} ms after SIGTERM`)
assert.strictEqual(code, 1001, `expected close code 1001, got ${code}`)
NODE
