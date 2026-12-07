/**
 * Closer is a similar-stripped version of runnable from
 * mocha. This turns any shutdown functions into easier
 * to run `closer` functions, that will time-out, and also
 * wait for their closure to finish if working with
 * some sort of client library
 *
 * Probably overkill but will be removed or strip if needed
 *
 * @see https://github.com/mochajs/mocha/blob/master/lib/runnable.js
 * */
import { JSErrorCallback } from '../types/callback'
import { Optional } from '../types/optional'

enum STATE {
  /**
   * Value of `state` prop when a `Runnable` has failed
   */
  FAILED = 'failed',
  /**
   * Value of `state` prop when a `Runnable` has passed
   */
  PASSED ='passed',
  /**
   * Waiting to be run
   * */
  WAITING = 'waiting',
  /**
   * The closure is running
   * */
  RUNNING = 'running'
}

/** Run shutdown work synchronously, return a promise or accept a completion callback. */
export type ClosureFunction =
  ((this: Closure) => void | Promise<void>) |
  ((this: Closure, done: (err?: Error) => void) => void)

/**
 * Create a closure to handle any closing requests
 *
 * @param {Function} fn
 *
 * @class
 * */
export class Closure {
  /** Execution states: WAITING, RUNNING, PASSED and FAILED. */
  static STATE = STATE

  #timeout: number

  #timer?: NodeJS.Timeout

  #callback?: JSErrorCallback

  #duration?: number

  private readonly fn: ClosureFunction

  private readonly async: boolean

  private readonly sync: boolean

  /** Record whether the closure has exceeded its timeout. */
  public timedOut: boolean

  /** Current execution state. */
  public state: STATE

  /** Store a shutdown function with a default timeout of 1000 milliseconds. */
  constructor (fn: ClosureFunction) {
    this.fn = fn
    this.async = !!(fn && fn.length)
    this.sync = !this.async
    this.#timeout = 1000

    this.timedOut = false
    this.state = STATE.WAITING
  }

  /**
   * Check if this is waiting to be run
   *
   */
  isWaiting () {
    return this.state === STATE.WAITING
  }

  /**
   * Check if the closure has been run
   *
   * */
  hasRan () {
    return !this.isWaiting() && [STATE.FAILED, STATE.PASSED].includes(this.state)
  }

  /**
   * Return `true` if this Runnable has failed.
   * @return {boolean}
   */
  isFailed () {
    return !this.isWaiting() && this.state === STATE.FAILED
  }

  /**
   * Return `true` if this Runnable has passed.
   * @return {boolean}
   */
  isPassed () {
    return !this.isWaiting() && this.state === STATE.PASSED
  }

  /** Read the timeout in milliseconds. */
  timeout (): number
  /**
   * Set or get timeout
   *
   * @param {number} [ms]
   *
   * @returns {Closure|number}
   * */
  timeout (ms: number): Closure
  timeout (ms?: number): number | Closure {
    if (!arguments.length) {
      return this.#timeout
    }

    this.#timeout = ms!

    if (this.#timer != null) {
      this.resetTimeout()
    }

    return this
  }

  /**
   * Clear the timeout.
   *
   * @private
   */
  private clearTimeout () {
    clearTimeout(this.#timer)
  }

  /**
   * Reset the timeout.
   *
   * @private
   */
  private resetTimeout () {
    const self = this
    const ms = this.timeout()

    if (ms === 0) {
      return
    }

    this.clearTimeout()
    this.#timer = setTimeout(function () {
      if (self.timeout() === 0) {
        return
      }

      ;(self.#callback != null) && self.#callback(self._timeoutError(ms))
      self.timedOut = true
    }, ms)
  }

  /**
   * Run the saved closure function
   *
   * @param {Function} fn
   * */
  run (fn: JSErrorCallback) {
    const self: Closure = this
    const start = new Date()
    let finished: boolean

    // There is a chance that the server may hang but the closures have already run so
    // no need to run them again
    if (this.hasRan() || this.state === STATE.RUNNING) return fn()
    this.state = STATE.RUNNING

    function done (err?: Optional<Error>) {
      const ms = self.timeout()
      if (self.timedOut) {
        return
      }

      if (finished) {
        // we have an issue
      }

      self.clearTimeout()
      self.#duration = new Date().valueOf() - start.valueOf()
      finished = true
      if ((err == null) && self.#duration > ms && ms > 0) {
        err = self._timeoutError(ms)
      }

      self.state = (err != null) ? STATE.FAILED : STATE.PASSED
      fn(err ?? undefined)
    }

    this.#callback = done

    if (this.async) {
      this.resetTimeout()

      try {
        callFnAsync(this.fn)
      } catch (err) {
        done(err as Error)
      }

      return
    }

    try {
      callFn(this.fn)
    } catch (err) {
      done(err as Error)
    }

    function callFn (fn: ClosureFunction) {
      const result = (fn as ((this: Closure) => void | Promise<void>)).call(self)
      if ((result != null) && typeof result.then === 'function') {
        self.resetTimeout()
        result.then(() => {
          done()
          return null
        }, (err) => done(err))
      } else {
        done()
      }
    }

    function callFnAsync (fn: ClosureFunction) {
      // eslint-disable-next-line
      var result = (fn as ((this: Closure, done: (err?: Error) => void) => void | Promise<unknown>)).call(self, function (err) {
        if (err != null) return done(err)

        if ((result != null) && typeof result.then === 'function') {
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
  _timeoutError (ms: number): Error {
    const msg = 'Timeout of ' +
      ms +
      'ms exceeded. For async hooks, ensure "done()" is called; if returning a Promise, ensure it resolves.'
    return new Error(msg)
  }
}

module.exports = { Closure }
