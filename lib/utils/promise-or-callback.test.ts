import { describe, expect, test } from '@jest/globals';

import { promiseOrCallback } from "./promise-or-callback";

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

});
