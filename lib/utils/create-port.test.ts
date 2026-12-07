import { afterEach, describe, expect, jest, test } from '@jest/globals';
import '../__jest__/to-be-within-range'

import { createPort, DEFAULT_PORT_RANGE } from './create-port'

describe('create-port', function () {

  afterEach(function () {
    jest.restoreAllMocks()
  })

  test('should preserve port 0', function () {
    expect(createPort(0)).toBe(0)
  })

  test('should include the maximum random port', function () {
    jest.spyOn(Math, 'random').mockReturnValue(0.9999999)

    expect(createPort()).toBe(DEFAULT_PORT_RANGE.max)
  })

  test('should warn once about the random default port', function () {
    const emitWarning = jest.spyOn(process, 'emitWarning').mockImplementation(() => {})
    jest.isolateModules(() => {
      const { createDefaultPort } = require('./create-port') as typeof import('./create-port')
      createDefaultPort()
      createDefaultPort()
    })

    expect(emitWarning).toHaveBeenCalledTimes(1)
    expect(emitWarning).toHaveBeenCalledWith(
      expect.any(String),
      expect.objectContaining({ type: 'DeprecationWarning', code: 'NETWORKING_DEP_RANDOM_DEFAULT_PORT' })
    )
  })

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
