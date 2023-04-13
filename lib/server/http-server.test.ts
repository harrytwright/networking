import '../__jest__/to-be-within-range'
import { write, waitFor } from '../__jest__/tcp-helpers'
import { describe, expect, test, afterEach, beforeAll, afterAll, jest } from '@jest/globals';

import * as net from "net";
import * as path from 'path'
import type { PathLike } from "fs";
import { EventEmitter } from "events";

import { HTTPServer } from './http-server'
import { createPort, DEFAULT_PORT_RANGE } from "../utils/create-port";
import * as http from "http";

const close = async (server: HTTPServer) => {
  try {
    await server.close()
  } catch (err) {
    expect((err as Error).message).toMatch(/Server is not running/)
  }
}

describe('HTTPServer', function () {

  let server: HTTPServer | HTTPServer[]

  afterEach(async function ()  {
    if (server != null) {
      if (Array.isArray(server)) {
        for (const httpServer of server) {
          await close(httpServer)
        }
      } else {
        await close(server)
      }
    }
  })

  beforeAll(function () {
    process.on('log', console.log)
    process.on('uncaughtException', console.error)
  })

  afterAll(function () {
    process.removeListener('log', console.log)
    process.removeListener('uncaughtException', console.error)
  })

  test('should create valid server object', function () {
    server = new HTTPServer()

    expect(server).toBeInstanceOf(EventEmitter)
    expect(server.port).toBeNull()
    expect(server.readyState).toEqual(HTTPServer.STATES.disconnected)
  })

  test('should listen on random port', async function () {
    server = new HTTPServer()
    await server.listen(() => { })

    expect(server.port).toBeWithinRange(DEFAULT_PORT_RANGE.min, DEFAULT_PORT_RANGE.max)
    expect(server.readyState).toEqual(HTTPServer.STATES.connected)
  })

  test('should fail on multiple listen calls', async function () {
    const port = createPort()

    server = new HTTPServer()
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

    const initialServer = new HTTPServer()
    await initialServer.listen(() => { }, { port })
    server.push(initialServer)

    try {
      const secondServer = new HTTPServer()
      server.push(secondServer)

      await secondServer.listen(() => { }, { port })
      expect(true).toBeFalsy()
    } catch (err) {
      expect(err).not.toBeNull()
    }
  })


  test('should allow connections', function (done) {
    const port = createPort()
    const fn = jest.fn((req, res: http.ServerResponse) => {
      res.end('<h1>Header</h1>')
    })

    server = new HTTPServer()

    server.listen(fn, { port }, (err, server) => {
      expect(err).toBeNull()
      expect(server).not.toBeNull()
      expect(server?.readyState).toEqual(HTTPServer.STATES.connected)

      const req = http.request({ port, hostname: 'localhost', method: 'GET' }, res => {
        expect(fn).toBeCalledTimes(1)
        done()
      })
      req.end()
    })
  })
});
