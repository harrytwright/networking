import { describe, expect, test } from '@jest/globals';
import '../__jest__/to-be-within-range'

import { createPort, DEFAULT_PORT_RANGE } from './create-port'

describe('create-port', function () {

  test('should normalise value', function () {
    const port = createPort('443')
    expect(port).toEqual(443)
  });

  test('should work with named pipes', function () {
    const port = createPort('etc/pipes/server')
    expect(port).toEqual('etc/pipes/server')
  });

  test('should generate random port', function () {
    const port = createPort()
    expect(port).toBeWithinRange(DEFAULT_PORT_RANGE.min, DEFAULT_PORT_RANGE.max)
  })

  test('should generate random port if passed anything but str|number', function () {
    // @ts-ignore
    const port = createPort({})
    expect(port).toBeWithinRange(DEFAULT_PORT_RANGE.min, DEFAULT_PORT_RANGE.max)
  })
});
