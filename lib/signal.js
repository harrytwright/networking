const logger = require('./utils/proc-log')

/**
 * Very, very basic event emitter
 *
 * @see This is for https://github.com/nodejs/node-v0.x-archive/issues/7872
 * */
function EE () {
  this.listeners = new Map([])
}

EE.prototype.on = function (signal, fn) {
  let listeners = []
  /* istanbul ignore next */
  if (this.listeners.has(signal)) listeners = this.listeners.get(signal)

  listeners.push(fn)
  this.listeners.set(signal, listeners)
}

EE.prototype.emit = function (signal, ...args) {
  if (!this.listeners.has(signal)) return this
  let listeners = this.listeners.get(signal)
  for (let i = 0; i < listeners.length; i++) {
    listeners[i](...args)
  }
  return this
}

EE.prototype.remove = function (signal) {
  this.listeners.delete(signal)
  return this
}

const event = Symbol.for('signal:event')

function SignalWatcher ({ signals = ['SIGINT', 'SIGQUIT', 'SIGUSR2', 'SIGTERM'], listener }) {
  this[event] = new EE()
  this.signals = signals
  this.listener = (signal) => {
    logger.warn('SignalWatcher', { signal }, 'signal received: %s', signal)
    listener(signal)
  }

  this.listening = false
}

SignalWatcher.prototype.listen = function () {
  this.listening = true

  const self = this;
  this.signals.forEach((signal) => {
    this[event].on(signal, this.listener)

    process.on(signal, () => {
      self[event].emit(signal, signal)
    })
  })
  return this
}

SignalWatcher.prototype.unlisten = function () {
  this.listening = false

  this.signals.forEach((signal) => {
    this[event].remove(signal)
  })

  return this
}

module.exports = SignalWatcher
