import { describe, expect, test, beforeAll, afterAll, afterEach, jest } from '@jest/globals';

import net from "net";
import http from "http";

import { parseArgs, Networking } from './networking'

import {HTTPServer, NetListener, TCPServer} from './server'
import type { Optional } from "./types/optional";

describe('parseArgs', function () {

  test('should return type with no args passed', function () {
    const [,,,type] = parseArgs()
    expect(type).toEqual('http')
  });

  test('should return type when passed as listener', function() {
    const [l, opts, callback, type, error] = parseArgs('net')
    expect(l).toBeUndefined()
    expect(opts).toBeUndefined()
    expect(type).toEqual('net')
    expect(callback).toBeUndefined()
    expect(error).toBeUndefined()
  });

  test('should return net listener and type when passed net listener', function() {
    const listener = (socket: net.Socket) => {}

    const [l, opts, callback, type, error] = parseArgs(listener)
    expect(l).toEqual(listener)
    expect(opts).toBeUndefined()
    expect(type).toEqual('net')
    expect(callback).toBeUndefined()
    expect(error).toBeUndefined()
  });

  test('should return http listener and type when passed http listener', function() {
    const listener: http.RequestListener = (req, res) => {}

    const [l, opts, callback, type, error] = parseArgs(listener, {})
    expect(l).toEqual(listener)
    expect(opts).not.toBeUndefined()
    expect(type).toEqual('http')
    expect(callback).toBeUndefined()
    expect(error).toBeUndefined()
  });

  test('should fail when not passed listener but callback and opts are passed', function() {
    // @ts-ignore
    const [l, opts, callback, type, error] = parseArgs({}, () => {})
    expect(l).toBeUndefined()
    expect(opts).toBeUndefined()
    expect(type).toEqual('http')
    expect(callback).toBeUndefined()
    expect(error).not.toBeUndefined()
  });

  test('should work passing callback to opts', function() {
    const callback = (err: Optional<Error>, server?: HTTPServer | null) => {}
    const listener: http.RequestListener = (req, res) => {}

    const [l, opts, cb, type, error] = parseArgs(listener, callback)
    expect(l).toEqual(listener)
    expect(opts).toBeUndefined()
    expect(type).toEqual('http')
    expect(cb).toEqual(callback)
    expect(error).toBeUndefined()
  });

  test('should work passing correct callback', function() {
    const callback = (err: Optional<Error>, server?: HTTPServer | null) => {}
    const listener: http.RequestListener = (req, res) => {}

    const [l, opts, cb, type, error] = parseArgs(listener, {}, callback)
    expect(l).toEqual(listener)
    expect(opts).not.toBeUndefined()
    expect(type).toEqual('http')
    expect(cb).toEqual(callback)
    expect(error).toBeUndefined()
  });

  test('should work passing type to callback', function() {
    const callback = (err: Optional<Error>, server?: HTTPServer | null) => {}
    const listener: http.RequestListener = (req, res) => {}

    const [l, opts, cb, type, error] = parseArgs(listener, callback, 'http')
    expect(l).toEqual(listener)
    expect(opts).toBeUndefined()
    expect(type).toEqual('http')
    expect(cb).toEqual(callback)
    expect(error).toBeUndefined()
  });

  test('should create valid arguments when fully loaded', function() {
    const options = { port: 3000 }
    const callback = (err: Optional<Error>, server?: HTTPServer | null) => {}
    const listener: http.RequestListener = (req, res) => {}

    const [l, opts, cb, type, error] = parseArgs(listener, options, callback, 'http')
    expect(l).toEqual(listener)
    expect(opts).toEqual(options)
    expect(type).toEqual('http')
    expect(cb).toEqual(callback)
    expect(error).toBeUndefined()
  });

  test('should return an error when conflicting types are passed', function() {
    const listener: http.RequestListener = (req, res) => {}

    const [l, opts, cb, type, error] = parseArgs(listener, 'net')
    expect(l).toEqual(listener)
    expect(opts).toBeUndefined()
    expect(cb).toBeUndefined()
    expect(type).toEqual('net')
    expect(error).not.toBeUndefined()
  });
});

describe('Networking', function () {

  test('should create valid networking object', function() {
    const networking = new Networking()
    expect(networking.server).not.toBeUndefined()
    expect(networking.server).toBeInstanceOf(HTTPServer)
    expect(networking).toBeInstanceOf(Networking)
    expect(networking.shutdownTimeout).toEqual(3000)
  });

  test('should throw when attaching a server to the default server', function () {
    const networking = new Networking()
    expect(() => networking.server.setHTTP(http.createServer())).toThrow('Cannot attach a server to the default `networking.server`')
  });

  test('should accept partial networking options', function () {
    const networking = new Networking({ shutdownTimeout: 5000 })
    expect(networking.shutdownTimeout).toEqual(5000)
  })

  describe('.estimatedTimeout', function () {
    test('should use the shutdown timeout without closures', function () {
      const networking = new Networking({ shutdownTimeout: 5000 })
      expect(networking.estimatedTimeout).toEqual(5000)

      networking.shutdownTimeout = 8000
      expect(networking.estimatedTimeout).toEqual(8000)
    })

    test('should allow the longest pending closure its timeout and grace period', function () {
      const networking = new Networking()
      expect(networking.closure(() => {}, 4000)).toBe(networking)
      networking.closure(() => {}, 2000)
      expect(networking.estimatedTimeout).toEqual(5000)
    })

    test('should keep the shutdown timeout for shorter closures', function () {
      const networking = new Networking()
      networking.closure(() => {}, 1000)
      expect(networking.estimatedTimeout).toEqual(3000)
    })
  })

  describe('.closure()', function () {
    test('should keep the shutdown timeout for a closure with its timer disabled', function () {
      const networking = new Networking({ shutdownTimeout: 1500 })
      networking.closure(() => {}, 0)
      expect(networking.estimatedTimeout).toEqual(1500)
    })

    test.each([-1, NaN, Infinity, -Infinity])('should reject invalid timeout %s', function (timeout) {
      const networking = new Networking()
      expect(() => networking.closure(() => {}, timeout)).toThrow(TypeError)
      expect(() => networking.closure(() => {}, timeout))
        .toThrow('closure timeout must be a non-negative finite number')
      expect(networking.estimatedTimeout).toEqual(3000)
    })
  })

  describe('.removeClosure()', function () {
    const shutdown = (networking: Networking) => new Promise<number>(resolve => {
      const dryRun = (code: number) => resolve(code)
      // @ts-expect-error dryRun is only available during testing
      networking.shutdown('reason', dryRun)
    })

    test('should not run a removed closure', async function () {
      const networking = new Networking()
      const removed = jest.fn(() => {})
      const kept = jest.fn(() => {})
      networking.closure(removed, 5000).closure(kept)

      expect(networking.removeClosure(removed)).toBe(networking)
      expect(networking.estimatedTimeout).toBe(networking.shutdownTimeout)
      expect(await shutdown(networking)).toBe(0)

      expect(removed).not.toHaveBeenCalled()
      expect(kept).toHaveBeenCalledTimes(1)
    })

    test('should run a closure once with its latest timeout when registered again', async function () {
      const networking = new Networking()
      const closure = jest.fn(() => {})
      networking.closure(closure, 5000).closure(closure, 4000)

      expect(networking.estimatedTimeout).toBe(5000)
      expect(await shutdown(networking)).toBe(0)
      expect(closure).toHaveBeenCalledTimes(1)
    })
  })

  describe('.watchSignals()', function () {
    test('should start watching signals', function () {
      const networking = new Networking()

      try {
        expect(networking.watchSignals()).toBe(networking)
        expect(networking.isWatchingSignals).toBe(true)
      } finally {
        networking['signalWatcher'].stop()
      }
    })
  })

  describe('.listen()', function () {
    test('should throw if net listener is passed as arguments', function() {
      const signals = ['SIGINT', 'SIGQUIT', 'SIGUSR2', 'SIGTERM']
      const listenerCounts = signals.map(signal => process.listenerCount(signal))
      const networking = new Networking()
      expect(networking.server).not.toBeUndefined()
      expect(networking.server).toBeInstanceOf(HTTPServer)

      const listener: NetListener = (socket: net.Socket) => {}

      // @ts-ignore
      expect(() => networking.listen(listener, {})).toThrow('Unable to process server type')
      expect(signals.map(signal => process.listenerCount(signal))).toEqual(listenerCounts)
      expect(networking.isWatchingSignals).toBe(false)
    });

    test('should fire up valid server', function(done) {
      const listener: http.RequestListener = (req, res) => {}

      const networking = new Networking()
      networking.listen(listener, (err, value) => {
        if (err)
          return done(err)

        expect(value).toEqual(networking.server)
        value?.close(done)
      })
    });
  });

  describe('.createServer()', function () {
    test('should throw if conflicting server types', function() {
      const networking = new Networking()
      expect(networking.server).not.toBeUndefined()
      expect(networking.server).toBeInstanceOf(HTTPServer)

      const listener: NetListener = (socket: net.Socket) => {}

      // @ts-ignore
      expect(() => networking.createServer(listener, 'http')).toThrow('Unable to process server type')
    });

    test('should not register a server when conflicting server types throw', function () {
      const networking = new Networking()
      const servers = (networking as unknown as { servers: unknown[] }).servers
      const serverCount = servers.length
      const listener: NetListener = (socket: net.Socket) => {}

      // @ts-expect-error conflicting server types are intentionally passed
      expect(() => networking.createServer(listener, 'http')).toThrow('Unable to process server type')
      expect(servers).toHaveLength(serverCount)
    })

    test('should create TCPServer', function() {
      const networking = new Networking()
      const server = networking.createServer('net')
      expect(server).toBeInstanceOf(TCPServer)
    });

    test('should listen when created with listener argument', function(done) {
      const listener: NetListener = (socket: net.Socket) => {}
      const networking = new Networking()
      networking.createServer(listener, (err, value) => {
        if (err)
          return done(err)

        expect(value).toBeInstanceOf(TCPServer)
        value?.close(done)
      })
    });
  });

  describe('.close()', function () {
    test('should trigger server close event', function(done) {
      const listener: http.RequestListener = (req, res) => {}

      const networking = new Networking()
      const server = networking.server

      server.on('close', done)
      server.on('error', done)

      networking.listen(listener, (err, value) => {
        expect(err).toBeNull()
        expect(value).toEqual(server)
        networking.close()
      })
    });

    test('should use callback', function(done) {
      const listener: http.RequestListener = (req, res) => {}

      const networking = new Networking()
      const server = networking.server

      networking.listen(listener, (err, value) => {
        expect(err).toBeNull()
        expect(value).toEqual(server)
        networking.close(done)
      })
    });

    test('should resolve when the default server has never started', async function () {
      const networking = new Networking()
      await expect(networking.close()).resolves.toBeUndefined()
    })

    test('should close a created server when the default server has never started', async function () {
      const networking = new Networking()
      const listener: NetListener = (socket: net.Socket) => {}
      const server = await networking.createServer(listener)

      try {
        expect(networking.server.raw).toBeNull()
        expect(server.raw).not.toBeNull()
        await expect(networking.close()).resolves.toBeUndefined()
        expect(server.raw).toBeNull()
      } finally {
        if (server.raw != null) await server.close()
      }
    })

    test('should resolve when called again after closing a server', async function () {
      const networking = new Networking()
      const listener: NetListener = (socket: net.Socket) => {}
      const server = await networking.createServer(listener)

      try {
        await networking.close()
        await expect(networking.close()).resolves.toBeUndefined()
      } finally {
        if (server.raw != null) await server.close()
      }
    })

    test('should propagate errors from closing a running server', async function () {
      const networking = new Networking()
      const listener: NetListener = (socket: net.Socket) => {}
      const server = await networking.createServer(listener)
      const error = new Error('Running server close failed')
      const close = jest.spyOn(server, 'close').mockImplementation(() => Promise.reject(error))

      try {
        await expect(networking.close()).rejects.toMatchObject({ errors: [error] })
      } finally {
        close.mockRestore()
        await server.close()
      }
    })

    test('should wait for every server before rejecting with all close errors', async function () {
      const networking = new Networking()
      const listener: NetListener = (socket: net.Socket) => {}
      const first = await networking.createServer(listener)
      const second = await networking.createServer(listener)
      const firstError = new Error('First server close failed')
      const secondError = new Error('Second server close failed')
      let rejectSecond!: (err: Error) => void
      const closes = [
        jest.spyOn(first, 'close').mockImplementation(() => Promise.reject(firstError)),
        jest.spyOn(second, 'close').mockImplementation(() => new Promise<void>((_, reject) => { rejectSecond = reject }))
      ]

      try {
        let settled = false
        const closing = networking.close().finally(() => { settled = true })
        closing.catch(() => {})

        await new Promise(resolve => setImmediate(resolve))
        expect(settled).toBe(false)

        rejectSecond(secondError)
        await expect(closing).rejects.toMatchObject({ errors: [firstError, secondError] })
      } finally {
        closes.forEach(close => close.mockRestore())
        await Promise.all([first.close(), second.close()])
      }
    })

    test('should return promise', function(done) {
      const listener: http.RequestListener = (req, res) => {}

      const networking = new Networking()
      const server = networking.server

      networking.listen(listener, (err, value) => {
        expect(err).toBeNull()
        expect(value).toEqual(server)
        networking.close().then(() => done()).catch(done)
      })
    });
  });

  describe('.shutdown()', function () {

    let networking: Networking;

    afterEach(async function () {
      if (networking) {
        try {
          await networking.close()
        } catch (err) {}
      }
    });

    test('should finish an in-flight HTTP response during shutdown', async function () {
      networking = new Networking()
      let responseTimer: ReturnType<typeof setTimeout> | undefined
      let requestReceived!: () => void
      const received = new Promise<void>(resolve => { requestReceived = resolve })
      await networking.listen((req, res) => {
        responseTimer = setTimeout(() => res.end('done'), 250)
        requestReceived()
      })

      try {
        const response = new Promise<{ statusCode: number | undefined, body: string }>((resolve, reject) => {
          const req = http.get({ port: networking.server.port!, agent: false }, res => {
            let body = ''
            res.on('data', chunk => { body += chunk })
            res.once('error', reject)
            res.once('end', () => resolve({ statusCode: res.statusCode, body }))
          })
          req.once('error', reject)
        })
        await received
        const shutdown = new Promise<number>(resolve => {
          const dryRun = (code: number) => resolve(code)
          // @ts-expect-error dryRun is only available during testing
          networking.shutdown('reason', dryRun)
        })
        const [result, code] = await Promise.all([response, shutdown])

        expect(result.statusCode).toBe(200)
        expect(result.body).toBe('done')
        expect(code).toBe(0)
      } finally {
        clearTimeout(responseTimer)
      }
    })

    test('should watch signals only until shutdown', async function () {
      const signals = ['SIGINT', 'SIGQUIT', 'SIGUSR2', 'SIGTERM']
      const listenerCounts = signals.map(signal => process.listenerCount(signal))
      networking = new Networking({ shutdownTimeout: 5000 })
      expect(networking.isWatchingSignals).toBe(false)

      await networking.listen((req, res) => {})
      expect(networking.isWatchingSignals).toBe(true)
      expect(signals.map(signal => process.listenerCount(signal)))
        .toEqual(listenerCounts.map(count => count + 1))

      const code = await new Promise<number>(resolve => {
        const dryRun = (code: number) => resolve(code)
        // @ts-expect-error dryRun is only available during testing
        networking.shutdown('reason', dryRun)
      })

      expect(code).toEqual(0)
      expect(networking.isWatchingSignals).toBe(false)
      expect(signals.map(signal => process.listenerCount(signal))).toEqual(listenerCounts)
    })

    test('should allow a slow closure to finish within its configured timeout', async function () {
      networking = new Networking()
      networking.shutdownTimeout = 1000
      networking.closure(done => setTimeout(done, 1500), 2500)
      expect(networking.estimatedTimeout).toEqual(3500)
      await networking.listen((req, res) => {})

      const code = await new Promise<number>(resolve => {
        const dryRun = (code: number) => resolve(code)
        // @ts-expect-error dryRun is only available during testing
        networking.shutdown('reason', dryRun)
      })

      expect(code).toEqual(0)
    })

    test('should fail a closure that exceeds its configured timeout', async function () {
      networking = new Networking()
      let timer: ReturnType<typeof setTimeout> | undefined
      networking.closure(done => {
        timer = setTimeout(done, 1000)
      }, 300)
      await networking.listen((req, res) => {})

      try {
        const code = await new Promise<number>(resolve => {
          const dryRun = (code: number) => resolve(code)
          // @ts-expect-error dryRun is only available during testing
          networking.shutdown('reason', dryRun)
        })

        expect(code).toEqual(1)
      } finally {
        clearTimeout(timer)
      }
    })

    test('should promptly succeed shutdown when the default server has never started', async function () {
      networking = new Networking({ shutdownTimeout: 10000 })

      const code = await new Promise<number>(resolve => {
        const dryRun = (code: number) => resolve(code)
        // @ts-expect-error dryRun is only available during testing
        networking.shutdown('reason', dryRun)
      })

      expect(code).toEqual(0)
    })

    test('should wait for closures when a server fails to close', async function () {
      networking = new Networking()
      let closureFinished = false
      networking.closure(done => {
        setTimeout(() => {
          closureFinished = true
          done()
        }, 250)
      })
      await networking.listen((req, res) => {})
      await new Promise(resolve => networking.server.raw!.close(resolve))

      const code = await new Promise<number>(resolve => {
        const dryRun = (code: number) => resolve(code)
        // @ts-expect-error dryRun is only available during testing
        networking.shutdown('reason', dryRun)
      })

      expect(closureFinished).toBe(true)
      expect(code).toEqual(1)
    })

    test('should shutdown manually', function (done) {
      let dryRun = (code: number) => {
        expect(code).toEqual(0)
        done()
      }

      const listener: http.RequestListener = (req, res) => {}

      networking = new Networking()
      const server = networking.server

      networking.listen(listener, (err, value) => {
        expect(err).toBeNull()
        expect(value).toEqual(server)

        // We have to ignore this as dryRun is only a test parameter,
        // we could use a mocked process, but I don't want to mess with
        // process as best I can
        // @ts-ignore
        networking.shutdown('reason', dryRun)
      })
    });

    test('should work with valid closure', function(done) {
      let dryRun = (code: number) => {
        expect(code).toEqual(0)
        done()
      }

      const listener: http.RequestListener = (req, res) => {}

      networking = new Networking()
      const server = networking.server

      networking.closure(function (done) {
        setTimeout(done, 500)
      })

      networking.listen(listener, (err, value) => {
        expect(err).toBeNull()
        expect(value).toEqual(server)

        // We have to ignore this as dryRun is only a test parameter,
        // we could use a mocked process, but I don't want to mess with
        // process as best I can
        // @ts-ignore
        networking.shutdown('reason', dryRun)
      })
    });

    test('should return `1` with invalid closure', function(done) {
      let dryRun = (code: number) => {
        expect(code).toEqual(1)
        done()
      }

      const listener: http.RequestListener = (req, res) => {}

      networking = new Networking()
      const server = networking.server

      networking.closure(function (done) {
        setTimeout(() => {
          done(new Error('Failed'))
        }, 500)
      })

      networking.listen(listener, (err, value) => {
        expect(err).toBeNull()
        expect(value).toEqual(server)

        // We have to ignore this as dryRun is only a test parameter,
        // we could use a mocked process, but I don't want to mess with
        // process as best I can
        // @ts-ignore
        networking.shutdown('reason', dryRun)
      })
    });

    test('should return `1` when closure fails to close', function(done) {
      let timer: NodeJS.Timeout

      let dryRun = (code: number) => {
        expect(code).toEqual(1)
        clearTimeout(timer)
        done()
      }

      const listener: http.RequestListener = (req, res) => {}

      networking = new Networking()
      const server = networking.server

      networking.closure(function (done) {
        this.timeout(networking.shutdownTimeout * 2)
        timer = setTimeout(() => {
          done(new Error('Failed'))
        }, networking.shutdownTimeout * 2)
      })

      networking.listen(listener, (err, value) => {
        expect(err).toBeNull()
        expect(value).toEqual(server)

        // We have to ignore this as dryRun is only a test parameter,
        // we could use a mocked process, but I don't want to mess with
        // process as best I can
        // @ts-ignore
        networking.shutdown('reason', dryRun)
      })
    });
  });
});
