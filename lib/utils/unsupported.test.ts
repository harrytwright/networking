import { describe, expect, test } from '@jest/globals';

import { checkForUnsupportedNode } from './unsupported'

describe('unsupported', function () {

  // This test will fail only on unsupported node versions
  test('should be supported', function () {
    expect(checkForUnsupportedNode()).toBeFalsy()
  });

});
