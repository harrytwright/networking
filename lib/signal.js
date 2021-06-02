const logger = require('./utils/proc-log')

/**
 * @typedef {Object} SignalWatcherOptions
 *
 * @property {[string]} [signals]
 * @property {Function} [listener]
 * */

/**
 * Very, very basic event emitter
 *
 * @see This is for https://github.com/nodejs/node-v0.x-archive/issues/7872
 *
 * @private
 * */
class EE {
  /**
   * Create new event emitter
   * */
  constructor () {
    this.listeners = new Map([])
  }

  /**
   * On the signal call the function
   *
   * @param {string} signal - Signal to listen for
   * @param {Function} fn - Function to be called
   *
   * @return {EE}
   * */
  on (signal, fn) {
    let listeners = []
    /* istanbul ignore next */
    if (this.listeners.has(signal)) listeners = this.listeners.get(signal)

    listeners.push(fn)
    this.listeners.set(signal, listeners)

    return this
  }

  /**
   * Emit the signal
   *
   * @param {string} signal - Signal being called
   * @param {...any} args - Arguments to be passed back to the user
   *
   * @return {EE}
   * */
  emit (signal, ...args) {
    if (!this.listeners.has(signal)) { return this }
    const listeners = this.listeners.get(signal)
    for (let i = 0; i < listeners.length; i++) {
      listeners[i](...args)
    }
    return this
  }

  /**
   * Remove a listener for signal
   *
   * @param {string} signal
   * @return {EE}
   * */
  remove (signal) {
    this.listeners.delete(signal)
    return this
  }
}

const event = Symbol.for('signal:event')

/**
 * Simple `process.on` watcher
 * */
class SignalWatcher {
  /**
   * Create a new watcher
   *
   * @param {SignalWatcherOptions} opts
   * */
  constructor ({ signals = ['SIGINT', 'SIGQUIT', 'SIGUSR2', 'SIGTERM'], listener }) {
    this[event] = new EE()
    this.signals = signals
    this.listener = (signal) => {
      logger.warn('SignalWatcher', { signal }, 'signal received: %s', signal)
      listener(signal)
    }

    this.listening = false
  }

  /**
   * Start listening
   *
   * @returns {SignalWatcher}
   * */
  listen () {
    this.listening = true

    const self = this
    this.signals.forEach((signal) => {
      this[event].on(signal, this.listener)

      process.on(signal, () => {
        self[event].emit(signal, signal)
      })
    })
    return this
  }

  /**
   * Grammatically very correct of course
   *
   * @returns {SignalWatcher}
   * */
  unlisten () {
    this.listening = false

    this.signals.forEach((signal) => {
      this[event].remove(signal)
    })

    return this
  }
}

module.exports = { SignalWatcher }
