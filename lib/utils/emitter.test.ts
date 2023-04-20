import { describe, expect, test } from '@jest/globals';

import { SignalEE } from "./emitter";

describe('SignalEE', function () {

  test('should create valid event emitter', function () {
    const emitter = new SignalEE()
    expect(emitter).toBeInstanceOf(SignalEE)
  })

  test('should add listener', function () {
    const emitter = new SignalEE()
    emitter.once('SIGINT', (code: number) => {
      expect(code).toEqual(-1)
    })

    expect(emitter.listenersCount('SIGINT')).toEqual(1)
  })

  test('should emit listener', function (done) {
    const emitter = new SignalEE()
    emitter.once('SIGINT', (code: number) => {
      expect(code).toEqual(-1)
      done()
    })

    expect(emitter.listenersCount('SIGINT')).toEqual(1)

    emitter.emit('SIGINT', -1)
  })

  test('should remove listeners', function () {
    const emitter = new SignalEE()
    emitter.once('SIGINT', (code: number) => {
      expect(code).toEqual(-1)
    })

    expect(emitter.listenersCount('SIGINT')).toEqual(1)
    expect(emitter.removeAllListeners('SIGINT')).toBeTruthy()
    expect(emitter.listenersCount('SIGINT')).toEqual(0)
  })
});
