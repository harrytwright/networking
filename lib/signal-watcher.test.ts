import { EventEmitter } from "events";

import { describe, expect, test, beforeAll, afterAll, afterEach } from '@jest/globals';

import { SignalWatcher } from './signal-watcher'

describe('signal', function () {

  /**
   * @type {SignalWatcher|undefined}
   * */
  let watcher: SignalWatcher;
  let _process: NodeJS.Process;

  beforeAll(function () {
    _process = process
    // @ts-ignore
    process = Object.assign(
      new EventEmitter(),
      {
        argv: ['/node', ..._process.argv.slice(1)],
        cwd: _process.cwd,
        env: _process.env,
        exit () {},
        exitCode: 0,
        version: _process.version,
        stdout: _process.stdout,
        stderr: _process.stderr,
        emitWarning () { },
        // @ts-ignore
        nextTick(callback, ...args) { _process.nextTick(callback, ...args) }
      }
    )
  })

  afterAll(function () {
    process = _process
  })

  afterEach(function () {
    if (watcher && watcher.isListening) watcher.stop()
  })

  describe('process signal handlers', function () {
    const signals = ['SIGINT', 'SIGQUIT', 'SIGUSR2', 'SIGTERM']

    test('should remove only its own handlers when stopped', function () {
      const otherListener = () => {}
      signals.forEach(signal => process.on(signal, otherListener))
      const listenerCounts = signals.map(signal => process.listenerCount(signal))

      try {
        watcher = new SignalWatcher({ listener: () => {} })
        expect(watcher.listen()).toBe(watcher)
        expect(signals.map(signal => process.listenerCount(signal)))
          .toEqual(listenerCounts.map(count => count + 1))

        expect(watcher.stop()).toBe(true)
        expect(signals.map(signal => process.listenerCount(signal))).toEqual(listenerCounts)
        signals.forEach(signal => expect(process.listeners(signal)).toContain(otherListener))
      } finally {
        signals.forEach(signal => process.removeListener(signal, otherListener))
      }
    })

    test('should add only one handler per signal when already listening', function () {
      const listenerCounts = signals.map(signal => process.listenerCount(signal))
      watcher = new SignalWatcher({ listener: () => {} }).listen()

      expect(watcher.listen()).toBe(watcher)
      expect(signals.map(signal => process.listenerCount(signal)))
        .toEqual(listenerCounts.map(count => count + 1))
    })
  })

  describe('listening to custom signals', function () {
    test('should call the listener', function (done) {
      const listener = (signal: string) => {
        expect(signal).toEqual('SIGINT')
        done()
      }

      watcher = new SignalWatcher({
        signals: ['SIGINT'],
        listener
      }).listen()

      process.emit('SIGINT')
    })
  })

  describe('listening to default close signals', function () {
    test('should call the listener', function (done) {
      const listener = (signal: string) => {
        expect(signal).toEqual('SIGINT')
        done()
      }

      watcher = new SignalWatcher({
        listener
      }).listen()

      process.emit('SIGINT', 'SIGUSR1')
    })
  })

  // The way this works everything is on the same tick,
  describe('only being called once', function () {
    test('should only be called once', function (done) {
      let called = 0
      const listener = () => {
        called++
      }

      watcher = new SignalWatcher({
        signals: ['SIGURG'],
        listener
      }).listen()

      setTimeout(() => {
        process.emit('SIGURG')
        process.emit('SIGURG')

        if (called === 1) {
          done()
        } else {
          done(new Error('Listens array should have flushed'))
        }
      }, 500)
    })
  })

  // The way this works everything is on the same tick,
  describe('stopping listeners', function () {
    test('should not call the listener', function (done) {
      let watcher: SignalWatcher

      let called = 0
      const listener = () => {
        called++
      }

      watcher = new SignalWatcher({
        signals: ['SIGURG'],
        listener
      }).listen()

      setTimeout(() => {
        process.emit('SIGURG')
        watcher.stop()
        process.emit('SIGURG')

        if (called === 1) {
          done()
        } else {
          done(new Error('Listens array should have flushed'))
        }
      }, 500)
    })
  })
})
