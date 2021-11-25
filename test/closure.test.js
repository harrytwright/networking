/**
 * Testing similar to `runnable`'s tests
 * */

const chai = require('chai')

chai.use(require('chai-match'))

const expect = chai.expect

const { Closure } = require('../lib/closure')

describe('closure', function () {
  describe('timeout', function () {
    describe('valid timeout', function () {
      var closure
      var timeout = 1000

      beforeEach(function () {
        closure = new Closure()
        closure.timeout(timeout)
      })

      describe('given numeric value', function () {
        it('should set the timeout value', function () {
          expect(closure.timeout()).to.be.eq(timeout)
        })
      })

      describe('given string timestamp', function () {
        it('should set the timeout value', function () {
          expect(closure.timeout()).to.be.eq(timeout)
        })
      })
    })
  })

  describe('run', function () {
    describe('when sync', function () {
      describe('without error', function () {
        it('should invoke the callback', function (done) {
          let counter = 0
          var closure = new Closure(() => {
            counter++
          })

          closure.run(function (err) {
            if (err) return done(err)
            expect(counter).to.be.eq(1)
            done()
          })
        })
      })

      describe('thrown exception', function () {
        it('should return the error', function (done) {
          var closure = new Closure(() => {
            throw new Error('fail')
          })

          closure.run(function (err) {
            expect(err.message).to.be.eq('fail')
            done()
          })
        })
      })
    })

    describe('when async', function () {
      describe('without error', function () {
        it('should invoke the callback', function (done) {
          var closure = new Closure(function (done) {
            setTimeout(done, 500)
          })

          closure.run((err) => {
            expect(err).to.be.undefined
            done()
          })
        })
      })

      describe('gh0003', function () {
        it('should not throw an error w/ var', function (done) {
          var closure = new Closure(function (done) {
            done()
          })

          closure.run((err) => {
            expect(err).to.be.undefined
            done()
          })
        })

        it('should pass with var, let, const', function (done) {
          var closure = new Closure(function (done) {
            process.nextTick(() => done())
          })

          closure.run((err) => {
            expect(err).to.be.undefined
            done()
          })
        })
      })

      describe('with an error', function () {
        it('should emit a single error', function (done) {
          var closure = new Closure(function (done) {
            done(new Error('fail'))
          })

          closure.run((err) => {
            expect(err.message).to.be.eq('fail')
            done()
          })
        })
      })

      describe('when an exception is thrown', function () {
        it('should emit a single error', function (done) {
          var closure = new Closure(function (done) {
            throw new Error('fail')
          })

          closure.run((err) => {
            expect(err.message).to.be.eq('fail')
            done()
          })
        })
      })
    })

    describe('when fn returns a promise', function () {
      describe('without error', function () {
        var fulfilledPromise = {
          then: function (fulfilled) {
            setTimeout(fulfilled)
          }
        }

        it('should invoke the callback', function (done) {
          var closure = new Closure(function () {
            return fulfilledPromise
          })

          closure.run((err) => {
            expect(err).to.be.undefined
            done()
          })
        })
      })

      describe('when the promise is rejected', function () {
        var expectedErr = new Error('fail')
        var rejectedPromise = {
          then: function (fulfilled, rejected) {
            setTimeout(function () {
              rejected(expectedErr)
            })
          }
        }

        it('invoke the callback with an error', function (done) {
          var closure = new Closure(function () {
            return rejectedPromise
          })

          closure.run((err) => {
            expect(err.message).to.be.eq('fail')
            done()
          })
        })
      })

      describe('when the promise takes too long to settle', function () {
        var foreverPendingPromise = {
          then: function () {}
        }

        it('should emit the timeout error', function (done) {
          var closure = new Closure(function () {
            return foreverPendingPromise
          })

          closure.timeout(10)

          closure.run((err) => {
            expect(err.message).to.match(/Timeout of 10ms exceeded.*$/)
            done()
          })
        })
      })
    })

    describe('if timed-out', function () {
      it('should ignore call to `done` and not execute callback again', function (done) {
        var closure = new Closure(function (done) {
          setTimeout(done, 20)
        })

        closure.timeout(10)
        closure.run(function (err) {
          expect(err.message).to.match(/^Timeout of 10ms/)

          // timedOut is set *after* this callback is executed
          process.nextTick(function () {
            expect(closure.timedOut, 'to be truthy')
            done()
          })
        })
      })
    })
  })

  describe('isFailed()', function () {
    it('should return `true` if test has not failed', function () {
      var closure = new Closure(function () {})
      // runner sets the state
      closure.run(function () {
        expect(closure.isFailed()).to.be.false
      })
    })

    it('should return `true` if test has failed', function () {
      var closure = new Closure(function () { throw new Error() })
      closure.run(function () {
        expect(closure.isFailed()).to.be.true
      })
    })

    it('should be the opposite of passed', function () {
      var closure = new Closure(function () { throw new Error() })
      closure.run(function () {
        expect(closure.isFailed()).to.be.true
        expect(closure.isPassed()).to.be.eq(!closure.isFailed())
      })
    })
  })

  describe('resetTimeout()', function () {
    it('should not time out if timeouts disabled after reset', function (done) {
      var closure = new Closure(function () {})
      closure.timeout(10)
      closure.resetTimeout()
      closure.timeout(0)
      setTimeout(function () {
        expect(closure.timedOut).to.be.false
        done()
      }, 20)
    })
  })

  describe('running twice', function () {
    it('should return an empty callback', function (done) {
      var closure = new Closure(function () { throw new Error() })

      let counter = 0
      closure.run(function (err) {
        counter++
        expect(err).to.not.be.null
      })

      closure.run(function (err) {
        counter++
        expect(err).to.be.undefined
        expect(counter).to.be.eq(2)
        done()
      })
    })
  })
})
