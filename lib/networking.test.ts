import { describe, expect, test, beforeAll, afterAll, afterEach } from '@jest/globals';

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
  });

  describe('.listen()', function () {
    test('should throw if net listener is passed as arguments', function() {
      const networking = new Networking()
      expect(networking.server).not.toBeUndefined()
      expect(networking.server).toBeInstanceOf(HTTPServer)

      const listener: NetListener = (socket: net.Socket) => {}

      // @ts-ignore
      expect(() => networking.listen(listener, {})).toThrow('Unable to process server type')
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

    test('should pass correct errors', function(done) {
      const networking = new Networking()
      networking.close().then(() => {
        done(new Error('Failed'))
      }).catch(err => {
        expect((err as Error).message).toMatch(/Server is not running/)
        done()
      })
    });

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
      let timer: NodeJS.Timer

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
