import { describe, expect, test } from '@jest/globals';

import { promiseOrCallback } from "./promise-or-callback";
import {EventEmitter} from "events";

describe('promiseOrCallback', function () {
  test('should return a valid promise', async function () {
    const passed = await promiseOrCallback<boolean>((fn => {
      setTimeout(
        () => process.nextTick(() => fn(null, true)),
        500
      )
    }))

    expect(passed).toBe(true)
  });

  test('should return a valid callback', function (done) {
    promiseOrCallback<boolean>((fn => {
      setTimeout(
        () => process.nextTick(() => fn(null, true)),
        500
      )
    }), (err, value) => {
      expect(err).toBeNull()
      expect(value).toBe(true)
      done()
    })
  });

  test('should handle error callback', function(done) {
    promiseOrCallback<boolean>((fn => {
      setTimeout(
        () => process.nextTick(() => fn(new Error('Failed'))),
        500
      )
    }), (err, value) => {
      expect(err).not.toBeNull()
      expect(value).toBeUndefined()
      done()
    })
  });

  test('should handle promise error', async function() {
    try {
      const passed = await promiseOrCallback<boolean>((fn => {
        setTimeout(
          () => process.nextTick(() => fn(new Error('Failed'))),
          500
        )
      }))

      expect(passed).toBeUndefined()
    } catch (err) {
      expect((err as Error).message).toMatch(/Failed/)
    }
  });

  test('should handle error event', function(done) {
    const ee = new EventEmitter()
    ee.on('error', (err) => {
      expect((err as Error).message).toMatch(/Failed/)
      done()
    })

    promiseOrCallback<boolean>((fn => {
      process.nextTick(() => fn(new Error('Failed')))
    }), ee).then(() => done(new Error('Should not reach')))
      .catch((err) => {
        expect((err as Error).message).toMatch(/Failed/)
      })
  });

  test('should handle error event with callback', function(done) {
    const ee = new EventEmitter()
    ee.on('error', (err) => {
      expect((err as Error).message).toMatch(/Failed/)
      done()
    })

    promiseOrCallback<boolean>((fn => {
      process.nextTick(() => fn(new Error('Failed')))
    }), (err) => {
      expect((err as Error).message).toMatch(/Failed/)
    }, ee)
  });
});
