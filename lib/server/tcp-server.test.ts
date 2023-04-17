import '../__jest__/to-be-within-range'
import { write, waitFor } from '../__jest__/tcp-helpers'
import { describe, expect, test, afterEach, xtest, jest } from '@jest/globals';

import * as net from "net";
import * as path from 'path'
import type { PathLike } from "fs";
import { EventEmitter } from "events";

import { TCPServer } from './tcp-server'
import { createPort, DEFAULT_PORT_RANGE } from "../utils/create-port";

const close = async (server: TCPServer) => {
  try {
    await server.close()
  } catch (err) {
    expect((err as Error).message).toMatch(/Server is not running/)
  }
}

describe('TCPServer', function () {

  let server: TCPServer | TCPServer[]
  let fileName: PathLike

  afterEach(async function ()  {
    if (server != null) {
      if (Array.isArray(server)) {
        for (const tcpServer of server) {
          await close(tcpServer)
        }
      } else {
        await close(server)
      }
    }
  })

  // beforeAll(function () {
  //   process.on('log', console.log)
  //   process.on('uncaughtException', console.error)
  // })
  //
  // afterAll(function () {
  //   process.removeListener('log', console.log)
  //   process.removeListener('uncaughtException', console.error)
  // })

  test('should create valid server object', function () {
    server = new TCPServer()

    expect(server).toBeInstanceOf(EventEmitter)
    expect(server.pipe()).toBeNull()
    expect(server.port).toBeNull()
    expect(server.readyState).toEqual(TCPServer.STATES.disconnected)
  })

  test('should listen on random port', async function () {
    server = new TCPServer()
    await server.listen(() => { })

    expect(server.port).toBeWithinRange(DEFAULT_PORT_RANGE.min, DEFAULT_PORT_RANGE.max)
    expect(server.readyState).toEqual(TCPServer.STATES.connected)
  })

  test('should listen on random pipe', async function () {
    fileName = path.join(process.cwd(), path.basename(__filename, '.test.ts'))

    server = new TCPServer()
    await server.listen(() => { }, { path: fileName })

    expect(server.port).toBeNull()
    expect(server.pipe()).toEqual(fileName)
    expect(server.readyState).toEqual(TCPServer.STATES.connected)
  })

  test('should fail on multiple listen calls', async function () {
    const port = createPort()

    server = new TCPServer()
    await server.listen(() => { }, { port })
    try {
      await server.listen(() => { }, { port })
      expect(true).toBeFalsy()
    } catch (err) {
      expect(err).not.toBeNull()
    }
  })

  test('should throw net.Server errors', async function () {
    const port = createPort()

    server = []

    const initialServer = new TCPServer()
    await initialServer.listen(() => { }, { port })
    server.push(initialServer)

    try {
      const secondServer = new TCPServer()
      server.push(secondServer)

      await secondServer.listen(() => { }, { port })
      expect(true).toBeFalsy()
    } catch (err) {
      expect(err).not.toBeNull()
    }
  })

  test('should have working listeners', function (done) {
    const message = 'Hello World'
    const port = createPort()

    server = new TCPServer()
    server.listen(waitFor(message, (buffer) => {
      expect(buffer.toString()).toEqual(message)
      done()
    }), { port }, (err) => {
      expect(err).toBeNull()

      const client = net.createConnection({ port })
      client.once('connect', () => {
        client.write(message)
      })

      client.once('error', done)
    })
  })

  test('should have working writable listeners', function (done) {
    const message = 'Hello World'
    const port = createPort()

    server = new TCPServer()
    server.listen(write(message), { port }, (err) => {
      expect(err).toBeNull()

      const client = net.createConnection({ port })
      client.once('data', data => {
        expect(data.toString()).toEqual(message)
        done()
      })

      client.once('error', done)
    })
  })

  /**
   *  This tests for `ECONNRESET`
   *
   *  We need to be as graceful as we possibly can be, so we should allow any writes/reads to be handled before
   *  we destroy the server
   * */
  xtest('ECONNRESET', function (done) {
    const message = 'Hello World'
    const port = createPort()

    const server = new TCPServer()

    let waiter = waitForCallback(() => {
      queueMicrotask(() => server.close())
    }, 6);

    server.listen(() => {
      console.log('listener')
      waiter()
    }, { port }, (err) => {
      expect(err).toBeNull()

      const client = net.createConnection({ port })
      client.once('ready', () => {
        console.log('ready')
        client.write(message, () => {
          console.log('written')
          waiter()
        })
        client.write(message, () => {
          console.log('written')
          waiter()
        })
        client.write(message, () => {
          console.log('written')
          waiter()
        })
        client.write(message, () => {
          console.log('written')
          waiter()
        })
        client.write(message, () => {
          console.log('written')
          waiter()
        })
      })

      client.once('close', () => {
        console.log('close')
        done()
      })

      client.once('error', (err) => {
        console.error('error', err)
      })
    })
  })

  test('should allow connections', function (done) {
    const port = createPort()
    const fn = jest.fn((socket: net.Socket) => {
      socket.end()
    })

    server = new TCPServer()
    server.listen(fn, { port }, (err, server) => {
      expect(err).toBeNull()
      expect(server).not.toBeNull()
      expect(server?.readyState).toEqual(TCPServer.STATES.connected)

      const client = net.createConnection({ port }, () => {
        expect(fn).toBeCalledTimes(process.platform === 'darwin' ? 0 : 1)
      })

      client.once('close', () => {
        expect(fn).toBeCalledTimes(1)
        done()
      })

      client.once('error', (err) => {
        done(err)
      })
    })
  })
});

function waitForCallback <T extends unknown[]>(fn: (...args: T) => void, count = 1): (...args: T) => void {
  let attempt = 0
  return (...args: T) => {
    if (count === ++attempt)
      return process.nextTick(fn, ...args)
  }
}
