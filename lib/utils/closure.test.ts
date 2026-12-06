import { beforeEach, describe, expect, test } from '@jest/globals';

import { Closure } from "./closure";

describe('closure', function () {
  describe('timeout', function () {
    describe('valid timeout', function () {
      var closure: Closure
      var timeout = 1000

      beforeEach(function () {
        closure = new Closure(() => { })
        closure.timeout(timeout)
      })

      describe('given numeric value', function () {
        test('should set the timeout value', function () {
          expect(closure.timeout()).toEqual(timeout)
        })
      })

      describe('given string timestamp', function () {
        test('should set the timeout value', function () {
          expect(closure.timeout()).toEqual(timeout)
        })
      })
    })
  })

  describe('run', function () {
    describe('when sync', function () {
      describe('without error', function () {
        test('should invoke the callback', function (done) {
          let counter = 0
          var closure = new Closure(() => {
            counter++
          })

          closure.run(function (err) {
            if (err) return done(err)
            expect(counter).toEqual(1)
            done()
          })
        })
      })

      describe('thrown exception', function () {
        test('should return the error', function (done) {
          var closure = new Closure(() => {
            throw new Error('fail')
          })

          closure.run(function (err) {
            expect(err?.message).toEqual('fail')
            done()
          })
        })
      })
    })

    describe('when async', function () {
      describe('without error', function () {
        test('should invoke the callback', function (done) {
          var closure = new Closure(function (done) {
            setTimeout(done, 500)
          })

          closure.run((err) => {
            expect(err).toBeUndefined()
            done()
          })
        })
      })

      describe('gh0003', function () {
        test('should not throw an error w/ var', function (done) {
          var closure = new Closure(function (done) {
            done()
          })

          closure.run((err) => {
            expect(err).toBeUndefined()
            done()
          })
        })

        test('should pass with var, let, const', function (done) {
          var closure = new Closure(function (done) {
            process.nextTick(() => done())
          })

          closure.run((err) => {
            expect(err).toBeUndefined()
            done()
          })
        })
      })

      describe('with an error', function () {
        test('should emit a single error', function (done) {
          var closure = new Closure(function (done) {
            done(new Error('fail'))
          })

          closure.run((err) => {
            expect(err?.message).toEqual('fail')
            done()
          })
        })
      })

      describe('when an exception is thrown', function () {
        test('should emit a single error', function (done) {
          var closure = new Closure(function () {
            throw new Error('fail')
          })

          closure.run((err) => {
            expect(err?.message).toEqual('fail')
            done()
          })
        })
      })
    })

    describe('when fn returns a promise', function () {
      describe('without error', function () {
        var fulfilledPromise = {
          then: function (fulfilled: (args: void) => void) {
            setTimeout(fulfilled)
          }
        }

        test('should invoke the callback', function (done) {
          var closure = new Closure(function () {
            return fulfilledPromise
          })

          closure.run((err) => {
            expect(err).toBeUndefined()
            done()
          })
        })
      })

      describe('when the promise is rejected', function () {
        var expectedErr = new Error('fail')
        var rejectedPromise = {
          then: function (fulfilled: Function, rejected: Function) {
            setTimeout(function () {
              rejected(expectedErr)
            })
          }
        }

        test('invoke the callback with an error', function (done) {
          var closure = new Closure(function () {
            return rejectedPromise
          })

          closure.run((err) => {
            expect(err?.message).toEqual('fail')
            done()
          })
        })
      })

      describe('when the promise takes too long to settle', function () {
        var foreverPendingPromise = {
          then: function () {}
        }

        test('should emit the timeout error', function (done) {
          var closure = new Closure(function () {
            return foreverPendingPromise
          })

          closure.timeout(10)

          closure.run((err) => {
            expect(err?.message).toMatch(/Timeout of 10ms exceeded.*$/)
            done()
          })
        })
      })
    })

    describe('if timed-out', function () {
      test('should ignore call to `done` and not execute callback again', function (done) {
        var closure = new Closure(function (done) {
          setTimeout(done, 20)
        })

        closure.timeout(10)
        closure.run(function (err) {
          expect(err?.message).toMatch(/^Timeout of 10ms/)

          // timedOut is set *after* this callback is executed
          process.nextTick(function () {
            expect(closure.timedOut).toBeTruthy()
            done()
          })
        })
      })
    })
  })
});
