/**
 * Closer is a similar stripped version of runnable from
 * mocha. This turns any shutdown functions into easier
 * to run `closer` functions, that will timeout, and also
 * wait for their closure to finish if working with
 * some sort of client library
 *
 * Probably overkill but will removed or strip if needed
 *
 * @see https://github.com/mochajs/mocha/blob/master/lib/runnable.js
 * */

const STATE = {
  /**
   * Value of `state` prop when a `Runnable` has failed
   */
  FAILED: 'failed',
  /**
   * Value of `state` prop when a `Runnable` has passed
   */
  PASSED: 'passed',
  /**
   * Waiting to be run
   * */
  WAITING: 'waiting',
  /**
   * The closure is running
   * */
  RUNNING: 'running'
}

/**
 * Create a closure to handle any closing requests
 *
 * @param {Function} fn
 *
 * @package
 * @class
 * */
class Closure {
  constructor (fn) {
    this.fn = fn
    this.async = fn && fn.length
    this.sync = !this.async
    this._timeout = 1000

    this.timedOut = false
    this.state = STATE.WAITING
  }

  /**
   * Check if this is waiting to be run
   *
   * @private
   */
  isWaiting () {
    return this.state === STATE.WAITING
  }

  /**
   * Check if the closure has been run
   *
   * @private
   * */
  hasRan () {
    return !this.isWaiting() && [STATE.FAILED, STATE.PASSED].includes(this.state)
  }

  /**
   * Return `true` if this Runnable has failed.
   * @return {boolean}
   * @private
   */
  isFailed () {
    return !this.isWaiting() && this.state === STATE.FAILED
  }

  /**
   * Return `true` if this Runnable has passed.
   * @return {boolean}
   * @private
   */
  isPassed () {
    return !this.isWaiting() && this.state === STATE.PASSED
  }

  /**
   * Set or get timeout
   *
   * @param {number} [ms]
   *
   * @returns {Closure|number}
   * */
  timeout (ms) {
    if (!arguments.length) {
      return this._timeout
    }

    this._timeout = ms

    if (this.timer) {
      this.resetTimeout()
    }
    return this
  }

  /**
   * Clear the timeout.
   *
   * @private
   */
  clearTimeout () {
    clearTimeout(this.timer)
  }

  /**
   * Reset the timeout.
   *
   * @private
   */
  resetTimeout () {
    const self = this
    const ms = this.timeout()

    if (ms === 0) {
      return
    }
    this.clearTimeout()
    this.timer = setTimeout(function () {
      if (self.timeout() === 0) {
        return
      }
      self.callback(self._timeoutError(ms))
      self.timedOut = true
    }, ms)
  }

  /**
   * Run the saved closure function
   *
   * @param {Function} fn
   * */
  run (fn) {
    const self = this
    const start = new Date()
    let finished

    // There is a chance that the server may hang but the closures have already ran
    // no need to run them again
    if (this.hasRan() || this.state === STATE.RUNNING) return fn()
    this.state = STATE.RUNNING

    function done (err) {
      const ms = self.timeout()
      if (self.timedOut) {
        return
      }

      if (finished) {
        // we have an issue
      }

      self.clearTimeout()
      self.duration = new Date() - start
      finished = true
      if (!err && self.duration > ms && ms > 0) {
        err = self._timeoutError(ms)
      }

      self.state = err ? STATE.FAILED : STATE.PASSED
      fn(err)
    }

    this.callback = done

    if (this.async) {
      this.resetTimeout()

      try {
        callFnAsync(this.fn)
      } catch (err) {
        done(err)
      }

      return
    }

    try {
      callFn(this.fn)
    } catch (err) {
      done(err)
    }

    function callFn (fn) {
      const result = fn.call(self)
      if (result && typeof result.then === 'function') {
        self.resetTimeout()
        result.then(() => {
          done()
          return null
        }, (err) => done(err))
      } else {
        done()
      }
    }

    function callFnAsync (fn) {
      // eslint-disable-next-line
      var result = fn.call(self, function (err) {
        if (err) return done(err)

        if (result && typeof result.then === 'function') {
          return done(
            new Error('Specify a callback *or* return a Promise; not both.')
          )
        }

        done()
      })
    }
  }

  /**
   * Instantiates a "timeout" error
   *
   * @param {number} ms - Timeout (in milliseconds)
   * @returns {Error} a "timeout" error
   * @private
   */
  _timeoutError (ms) {
    const msg = 'Timeout of ' +
      ms +
      'ms exceeded. For async hooks, ensure "done()" is called; if returning a Promise, ensure it resolves.'
    return new Error(msg)
  }
}

module.exports = { Closure }
