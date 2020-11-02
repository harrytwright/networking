const logger = require('./utils/proc-log')

function SignalWatcher({ signals = ['SIGINT', 'SIGQUIT', 'SIGUSR2', 'SIGTERM'], listener }) {
  this.signals = signals
  this.listener = listener
}

SignalWatcher.prototype.listen = function () {
  const self = this;

  this.signals.forEach((signal) => {
    process.on(signal, () => {
      logger.warn('SignalWatcher', { signal }, 'signal received: %s', signal)
      self.listener(signal)
    })
  })
}

SignalWatcher.prototype.unlisten = function () {
  this.signals.forEach((signal) => {
    process.removeListener(signal, this.listener)
  })
}

module.exports = SignalWatcher
