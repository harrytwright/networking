import '../__jest__/to-be-within-range'
import { write, waitFor } from '../__jest__/tcp-helpers'
import { describe, expect, test, afterEach, xtest, jest } from '@jest/globals';

import * as net from "net";
import * as path from 'path'
import type { PathLike } from "fs";
import { EventEmitter } from "events";

import listener from "@harrytwright/cron-protocol";

import { TCPServer } from './tcp-server'
import { DEFAULT_PORT_RANGE } from "../utils/create-port";

const close = async (server: TCPServer) => {
  try {
    await server.close()
  } catch (err) {
    expect((err as Error).message).toMatch(/Server is not running/)
  }
}

describe('TCPServer', function () {

  let server: TCPServer | TCPServer[]
  let attachedServer: net.Server | undefined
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

    if (attachedServer?.listening) {
      await new Promise<void>((resolve, reject) => {
        attachedServer!.close(err => err ? reject(err) : resolve())
      })
    }
    
    attachedServer = undefined
    jest.restoreAllMocks()
  })

  test('should create valid server object', function () {
    server = new TCPServer()

    expect(server).toBeInstanceOf(EventEmitter)
    expect(server.pipe()).toBeNull()
    expect(server.port).toBeNull()
    expect(server.readyState).toEqual(TCPServer.STATES.disconnected)
  })

  test('should listen on random port and warn about the default', async function () {
    const emitWarning = jest.spyOn(process, 'emitWarning').mockImplementation(() => {})
    jest.isolateModules(() => {
      const { TCPServer } = require('./tcp-server') as typeof import('./tcp-server')
      server = new TCPServer()
    })
    await (server as TCPServer).listen(() => { })

    expect((server as TCPServer).port).toBeWithinRange(DEFAULT_PORT_RANGE.min, DEFAULT_PORT_RANGE.max)
    expect((server as TCPServer).readyState).toEqual(TCPServer.STATES.connected)
    expect(emitWarning).toHaveBeenCalledTimes(1)
    expect(emitWarning).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({ type: 'DeprecationWarning', code: 'NETWORKING_DEP_RANDOM_DEFAULT_PORT' })
    )
  })

  test('should pass port 0 through to Node without warning', async function () {
    const listen = jest.spyOn(net.Server.prototype, 'listen')
    const emitWarning = jest.spyOn(process, 'emitWarning').mockImplementation(() => {})
    server = new TCPServer()
    await server.listen(() => { }, { port: 0 })

    expect(listen).toHaveBeenCalledWith(expect.objectContaining({ port: 0 }))
    expect(server.port).toBeGreaterThan(0)
    expect(emitWarning).not.toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({ code: 'NETWORKING_DEP_RANDOM_DEFAULT_PORT' })
    )
  })

  test('should emit connection once per socket on an attached server', async function () {
    const raw = net.createServer(socket => socket.end())
    attachedServer = raw
    server = new TCPServer()
    server.setServer(raw)
    const onConnection = jest.fn()
    server.on('connection', onConnection)

    await new Promise<void>((resolve, reject) => {
      raw.once('error', reject)
      raw.listen(0, resolve)
    })

    await new Promise<void>((resolve, reject) => {
      const client = net.connect({ port: (raw.address() as net.AddressInfo).port })
      client.once('connect', () => client.end())
      client.once('error', reject)
      client.once('close', () => resolve())
    })

    expect(onConnection).toHaveBeenCalledTimes(1)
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
    server = new TCPServer()
    await server.listen(() => { }, { port: 0 })
    const port = server.port!
    try {
      await server.listen(() => { }, { port })
      expect(true).toBeFalsy()
    } catch (err) {
      expect(err).not.toBeNull()
    }
  })

  test('should throw net.Server errors', async function () {
    server = []

    const initialServer = new TCPServer()
    await initialServer.listen(() => { }, { port: 0 })
    const port = initialServer.port!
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

  describe('listening', function () {
    test('should have working listeners', function (done) {
      const message = 'Hello World'

      server = new TCPServer()
      server.listen(waitFor(message, (buffer) => {
        expect(buffer.toString()).toEqual(message)
        done()
      }), { port: 0 }, (err, server) => {
        expect(err).toBeNull()

        const client = net.createConnection({ port: server!.port! })
        client.once('connect', () => {
          client.write(message)
        })

        client.once('error', done)
      })
    })

    test('should have working writable listeners', function (done) {
      const message = 'Hello World'

      server = new TCPServer()
      server.listen(write(message), { port: 0 }, (err, server) => {
        expect(err).toBeNull()

        const client = net.createConnection({ port: server!.port! })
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
     *  we destroy the server.
     *
     *  Weirdly this test works for everything but macOS, will leave it like this for now but will remove later
     *  when I add a graceful closer function to the constructor, will allow for any custom protocols to handle
     *  exit in their own way, i.e. a sort of closing ack if they require
     * */
    ;(process.platform === 'darwin' ? xtest : test)('ECONNRESET', function (done) {
      const message = 'Hello World'

      const server = new TCPServer()
      server.listen(() => {
        queueMicrotask(() => server.close())
      }, { port: 0 }, (err, server) => {
        expect(err).toBeNull()

        const client = net.createConnection({ port: server!.port! })
        client.once('ready', () => {
          client.write(message)
          client.write(message)
          client.write(message)
          client.write(message)
          client.write(message)
        })

        client.once('close', () => {
          done()
        })

        client.once('error', (err) => {
          done(err)
        })
      })
    })

    jest.retryTimes(3, { logErrorsBeforeRetry: true });
    test('should allow connections', function (done) {
      const fn = jest.fn((socket: net.Socket) => {
        socket.end()
      })

      server = new TCPServer()
      server.listen(fn, { port: 0 }, (err, server) => {
        expect(err).toBeNull()
        expect(server).not.toBeNull()
        expect(server?.readyState).toEqual(TCPServer.STATES.connected)

        const client = net.createConnection({ port: server!.port! }, () => {})

        client.once('close', () => {
          expect(fn).toHaveBeenCalledTimes(1)
          done()
        })

        client.once('error', (err) => {
          done(err)
        })
      })
    })

    test('should work with 3rd party listener function', function (done) {
      server = new TCPServer()
      server.listen(listener(socket => {
        socket.on('data', (value: { command: 'close' | string }) => {
          if (value.command === 'close') {
            done()
          }
        })
      }), { port: 0 }, (err, server) => {
        expect(err).toBeNull()

        const client = new listener.Client()
        client.connect({ port: server!.port! })

        client.once('connect', () => {
          client.write({ command: 'close' })
        })

        client.once('error', done)
      })
    })

    test('should work with 3rd party server', function (done) {
      const JSONProtoServer = new listener.Server()
      JSONProtoServer.on('data', (value: { command: 'close' | string }) => {
        if (value.command === 'close') {
          done()
        }
      })

      // When used this way, events have to be listened too
      server = new TCPServer()
      server.setServer(JSONProtoServer)
      server.once('error', done)

      JSONProtoServer.listen(0, () => {
        const client = new listener.Client()
        client.connect({ port: (JSONProtoServer.address() as net.AddressInfo).port })

        client.once('connect', () => {
          client.write({ command: 'close' })
        })

        client.once('error', done)
      })
    })
  });
});
