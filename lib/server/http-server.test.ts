import '../__jest__/to-be-within-range'
import { describe, expect, test, afterEach, beforeAll, afterAll, jest } from '@jest/globals';

import * as http from "http";
import * as net from 'net'
import { EventEmitter } from "events";

import Fastify from 'fastify'
// @ts-ignore
import express from 'express'
// @ts-ignore
import request from 'supertest'

import { HTTPServer } from './http-server'
import { DEFAULT_PORT_RANGE } from "../utils/create-port";

const close = async (server: HTTPServer) => {
  try {
    await server.close()
  } catch (err) {
    expect((err as Error).message).toMatch(/Server is not running/)
  }
}

describe('HTTPServer', function () {

  let server: HTTPServer | HTTPServer[]
  let attachedServer: http.Server | undefined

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

    if (attachedServer?.listening) {
      await new Promise<void>((resolve, reject) => {
        attachedServer!.close(err => err ? reject(err) : resolve())
      })
    }

    attachedServer = undefined
    jest.restoreAllMocks()
  })

  test('should create valid server object', function () {
    server = new HTTPServer()

    expect(server).toBeInstanceOf(EventEmitter)
    expect(server.port).toBeNull()
    expect(server.readyState).toEqual(HTTPServer.STATES.disconnected)
  })

  test('should listen on random port and warn about the default', async function () {
    const emitWarning = jest.spyOn(process, 'emitWarning').mockImplementation(() => {})
    jest.isolateModules(() => {
      const { HTTPServer } = require('./http-server') as typeof import('./http-server')
      server = new HTTPServer()
    })
    await (server as HTTPServer).listen(() => { })

    expect((server as HTTPServer).port).toBeWithinRange(DEFAULT_PORT_RANGE.min, DEFAULT_PORT_RANGE.max)
    expect((server as HTTPServer).readyState).toEqual(HTTPServer.STATES.connected)
    expect(emitWarning).toHaveBeenCalledTimes(1)
    expect(emitWarning).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({ type: 'DeprecationWarning', code: 'NETWORKING_DEP_RANDOM_DEFAULT_PORT' })
    )
  })

  test('should pass port 0 through to Node without warning', async function () {
    const listen = jest.spyOn(net.Server.prototype, 'listen')
    const emitWarning = jest.spyOn(process, 'emitWarning').mockImplementation(() => {})
    server = new HTTPServer()
    await server.listen(() => { }, { port: 0 })

    expect(listen).toHaveBeenCalledWith(expect.objectContaining({ port: 0 }))
    expect(server.port).toBeGreaterThan(0)
    expect(emitWarning).not.toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({ code: 'NETWORKING_DEP_RANDOM_DEFAULT_PORT' })
    )
  })

  describe('closing with open connections', function () {
    const agents: http.Agent[] = []
    let responseTimer: ReturnType<typeof setTimeout> | undefined

    afterEach(function () {
      clearTimeout(responseTimer)
      for (const agent of agents) agent.destroy()
      agents.length = 0
    })

    const receiveResponse = async (port: number, agent: http.Agent | false = false) => {
      return await new Promise<{
        statusCode: number | undefined
        headers: http.IncomingHttpHeaders
        body: string
        socket: net.Socket
      }>((resolve, reject) => {
        const req = http.get({ port, agent }, res => {
          const socket = res.socket
          let body = ''
          res.on('data', chunk => { body += chunk })
          res.once('error', reject)
          res.once('end', () => resolve({ statusCode: res.statusCode, headers: res.headers, body, socket }))
        })
        req.once('error', reject)
      })
    }

    const keepAliveAgent = () => {
      const agent = new http.Agent({ keepAlive: true })
      agents.push(agent)
      return agent
    }

    test('should let an in-flight request complete on close', async function () {
      server = new HTTPServer()
      let requestReceived!: () => void
      const received = new Promise<void>(resolve => { requestReceived = resolve })
      await server.listen((req, res) => {
        responseTimer = setTimeout(() => res.end('done'), 250)
        requestReceived()
      })

      const response = receiveResponse(server.port!)
      await received
      const [result] = await Promise.all([response, server.close()])

      expect(result.statusCode).toBe(200)
      expect(result.body).toBe('done')
    })

    test('should close promptly after an active keep-alive response', async function () {
      server = new HTTPServer()
      let requestReceived!: () => void
      const received = new Promise<void>(resolve => { requestReceived = resolve })
      await server.listen((req, res) => {
        responseTimer = setTimeout(() => res.end('done'), 250)
        requestReceived()
      })

      let responseEndedAt = 0
      const response = receiveResponse(server.port!, keepAliveAgent()).then(result => {
        responseEndedAt = performance.now()
        return result
      })
      await received
      const [result] = await Promise.all([response, server.close()])

      expect(result.statusCode).toBe(200)
      expect(result.body).toBe('done')
      expect(result.headers.connection).toBe('close')
      expect(performance.now() - responseEndedAt).toBeLessThan(1500)
    })

    test('should close idle keep-alive connections promptly', async function () {
      server = new HTTPServer()
      await server.listen((req, res) => res.end('done'))
      const response = await receiveResponse(server.port!, keepAliveAgent())
      expect(response.headers.connection).toBe('keep-alive')
      expect(response.socket.destroyed).toBe(false)
      const socketClosed = new Promise<void>(resolve => response.socket.once('close', () => resolve()))

      const startedAt = performance.now()
      await server.close()
      await socketClosed

      expect(performance.now() - startedAt).toBeLessThan(500)
      expect(response.socket.destroyed).toBe(true)
    })

    test('should finish a response whose headers were sent before close', async function () {
      server = new HTTPServer()
      let requestReceived!: () => void
      let endResponse!: () => void
      const received = new Promise<void>(resolve => { requestReceived = resolve })
      await server.listen((req, res) => {
        res.writeHead(200)
        res.write('a')
        endResponse = () => { res.end('b') }
        requestReceived()
      })

      let responseEndedAt = 0
      const response = receiveResponse(server.port!, keepAliveAgent()).then(result => {
        responseEndedAt = performance.now()
        return result
      })
      await received
      const closing = server.close()
      responseTimer = setTimeout(endResponse, 200)
      const [result] = await Promise.all([response, closing])

      expect(result.statusCode).toBe(200)
      expect(result.body).toBe('ab')
      expect(result.headers.connection).toBe('keep-alive')
      expect(performance.now() - responseEndedAt).toBeLessThan(1500)
    })

    test('should force a never-finishing response closed after closeTimeout', async function () {
      server = Object.assign(new HTTPServer(), { closeTimeout: 300 })
      let requestReceived!: () => void
      const received = new Promise<void>(resolve => { requestReceived = resolve })
      await server.listen((req, res) => {
        res.writeHead(200)
        res.write('unfinished')
        requestReceived()
      })

      const interrupted = new Promise<string>(resolve => {
        const req = http.get({ port: (server as HTTPServer).port!, agent: false }, res => {
          res.once('aborted', () => resolve('aborted'))
          res.once('error', () => resolve('error'))
          res.once('end', () => resolve('ended'))
          res.resume()
        })
        req.once('error', () => resolve('error'))
      })
      await received
      const startedAt = performance.now()
      const [outcome] = await Promise.all([interrupted, server.close()])
      const elapsed = performance.now() - startedAt

      expect(['aborted', 'error']).toContain(outcome)
      expect(elapsed).toBeGreaterThanOrEqual(250)
      expect(elapsed).toBeLessThan(1500)
    })

    test('should default closeTimeout to 2000 milliseconds', function () {
      server = new HTTPServer()
      expect(server).toHaveProperty('closeTimeout', 2000)
    })
  })

  describe('attached servers', function () {
    test('should emit connection once per socket on an attached server', async function () {
      const raw = http.createServer((req, res) => res.end())
      attachedServer = raw
      server = new HTTPServer()
      server.setHTTP(raw)
      const onConnection = jest.fn()
      server.on('connection', onConnection)

      await new Promise<void>((resolve, reject) => {
        raw.once('error', reject)
        raw.listen(0, resolve)
      })

      await new Promise<void>((resolve, reject) => {
        const req = http.get({ port: (raw.address() as net.AddressInfo).port, agent: false }, res => {
          res.once('error', reject)
          res.once('end', resolve)
          res.resume()
        })
        req.once('error', reject)
      })

      expect(onConnection).toHaveBeenCalledTimes(1)
    })

    test("should keep the consumer's error listeners after listening", async function () {
      const raw = http.createServer()
      attachedServer = raw
      const onConsumerError = jest.fn()
      raw.on('error', onConsumerError)
      server = new HTTPServer()
      server.setHTTP(raw)
      const onWrapperError = jest.fn()
      server.on('error', onWrapperError)

      await new Promise<void>((resolve, reject) => {
        raw.once('error', reject)
        raw.listen(0, resolve)
      })

      const error = new Error('boom')
      raw.emit('error', error)

      expect(onConsumerError).toHaveBeenCalledTimes(1)
      expect(onConsumerError).toHaveBeenCalledWith(error)
      expect(onWrapperError).toHaveBeenCalledTimes(1)
      expect(onWrapperError).toHaveBeenCalledWith(error)
    })

    test('should close an attached server that was already listening', async function () {
      const raw = http.createServer()
      attachedServer = raw
      await new Promise<void>((resolve, reject) => {
        raw.once('error', reject)
        raw.listen(0, resolve)
      })

      server = new HTTPServer()
      const onListening = jest.fn()
      server.on('listening', onListening)
      server.setHTTP(raw)

      expect(server.readyState).toEqual(HTTPServer.STATES.connected)
      expect(onListening).toHaveBeenCalledTimes(1)

      await server.close()

      expect(raw.listening).toBe(false)
      expect(server.readyState).toEqual(HTTPServer.STATES.closed)
    })

    test('should only log errors from an already listening server attached with emitErrors off', async function () {
      const raw = http.createServer()
      attachedServer = raw
      await new Promise<void>((resolve, reject) => {
        raw.once('error', reject)
        raw.listen(0, resolve)
      })

      server = new HTTPServer()
      server.setHTTP(raw, false)

      expect(() => raw.emit('error', new Error('boom'))).not.toThrow()
    })

    test('should forward errors once from an already listening server attached with emitErrors on', async function () {
      const raw = http.createServer()
      attachedServer = raw
      await new Promise<void>((resolve, reject) => {
        raw.once('error', reject)
        raw.listen(0, resolve)
      })

      server = new HTTPServer()
      server.setHTTP(raw)
      const onWrapperError = jest.fn()
      server.on('error', onWrapperError)
      const error = new Error('boom')

      raw.emit('error', error)

      expect(onWrapperError).toHaveBeenCalledTimes(1)
      expect(onWrapperError).toHaveBeenCalledWith(error)
    })

    test('should forward errors after listening on a server it created', async function () {
      server = new HTTPServer()
      await server.listen(() => {})
      const onError = jest.fn()
      server.on('error', onError)
      const error = new Error('boom')

      server.raw!.emit('error', error)

      expect(onError).toHaveBeenCalledTimes(1)
      expect(onError).toHaveBeenCalledWith(error)
    })
  })

  test('should close while the server is connecting', async function () {
    server = new HTTPServer()
    const listening = server.listen(() => {})
    expect(server.readyState).toEqual(HTTPServer.STATES.connecting)

    const closing = server.close()
    await Promise.all([listening, closing])

    expect(server.readyState).toEqual(HTTPServer.STATES.closed)
    expect(server.listenerCount(HTTPServer.STATES.connected)).toEqual(0)
    expect(server.listenerCount(HTTPServer.STATES.disconnected)).toEqual(0)
  })

  test('should close while connecting even if listening fails', async function () {
    const boundServer = net.createServer()
    await new Promise<void>((resolve, reject) => {
      boundServer.once('error', reject)
      boundServer.listen(0, resolve)
    })

    try {
      const port = (boundServer.address() as net.AddressInfo).port
      server = new HTTPServer()
      const listening = server.listen(() => {}, { port }).catch(err => err)
      expect(server.readyState).toEqual(HTTPServer.STATES.connecting)

      const closing = server.close()
      const [error] = await Promise.all([listening, closing])

      expect(error).toMatchObject({ code: 'EADDRINUSE' })
      expect(server.readyState).toEqual(HTTPServer.STATES.closed)
      expect(server.listenerCount(HTTPServer.STATES.connected)).toEqual(0)
      expect(server.listenerCount(HTTPServer.STATES.disconnected)).toEqual(0)
    } finally {
      await new Promise<void>((resolve, reject) => {
        boundServer.close(err => err ? reject(err) : resolve())
      })
    }
  })

  test('should fail on multiple listen calls', async function () {
    server = new HTTPServer()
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

    const initialServer = new HTTPServer()
    await initialServer.listen(() => { }, { port: 0 })
    const port = initialServer.port!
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
    const fn = jest.fn((req, res: http.ServerResponse) => {
      res.end('<h1>Header</h1>')
    })

    server = new HTTPServer()
    server.listen(fn, { port: 0 }, (err, server) => {
      expect(err).toBeNull()
      expect(server).not.toBeNull()
      expect(server?.readyState).toEqual(HTTPServer.STATES.connected)

      const req = http.request({ port: server!.port!, hostname: 'localhost', method: 'GET' }, res => {
        expect(fn).toHaveBeenCalledTimes(1)
        done()
      })
      req.end()
    })
  })

  test('should work with express', function (done) {
    const app = express()
    app.get('/', (req, res) => {
      res.status(201).json({ hello: 'express' }).end()
    })

    server = new HTTPServer()
    server.listen(app, { port: 0 }, (err, server) => {
      expect(err).toBeNull()
      expect(server).not.toBeNull()
      expect(server?.readyState).toEqual(HTTPServer.STATES.connected)

      const req = http.request({ port: server!.port!, hostname: 'localhost', method: 'GET' }, res => {
        let buffer = ''
        res.on('data', data => {
          buffer += data
        })

        res.on('end', () => {
          expect(JSON.parse(buffer)).toEqual({ hello: 'express' })
          done()
        })

        res.on('error', done)
      })
      req.end()
    })
  })

  test('should work with fastify', function (done) {
    const fastify = Fastify({
      logger: false
    })

    fastify.get('/', function (request, reply) {
      reply.send({ hello: 'fastify' })
    })

    server = new HTTPServer()
    server.setHTTP(fastify)
    fastify.listen({ port: 0 }, (err, address) => {
      expect(err).toBeNull()
      expect((server as HTTPServer).readyState).toEqual(HTTPServer.STATES.connected)

      const req = http.request({ port: (fastify.server.address() as net.AddressInfo).port, hostname: 'localhost', method: 'GET' }, res => {
        let buffer = ''
        res.on('data', data => {
          buffer += data
        })

        res.on('end', () => {
          expect(JSON.parse(buffer)).toEqual({ hello: 'fastify' })
          done()
        })

        res.on('error', done)
      })
      req.end()
    })
  })


  test('should work with express supertest', function(done) {
    const app = express()
    app.get('/', (req, res) => {
      res.status(201).json({ hello: 'express' }).end()
    })

    server = new HTTPServer()
    server.listen(app)

    request(server as unknown as http.Server)
      .get('/')
      .expect('Content-Type', /json/)
      .expect(201)
      .end((err, res) => {
        if (err)
          return done(err)

        expect(res.body).toEqual({ hello: 'express' })
        done()
      })
  });

  test('should work with fastify supertest', function(done) {
    const fastify = Fastify({
      logger: false
    })

    fastify.get('/', function (request, reply) {
      reply.send({ hello: 'fastify' })
    })

    server = new HTTPServer() as HTTPServer
    server.setHTTP(fastify)

    fastify.listen().then(() => {
      request(server as unknown as http.Server)
        .get('/')
        .expect('Content-Type', /json/)
        .expect(200)
        .end((err, res) => {
          if (err)
            return done(err)

          expect(res.body).toEqual({ hello: 'fastify' })
          done()
        })
    }, done)
  });
});
