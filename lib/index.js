const Server = require('./server')
const Closure = require('./closure')
const SignalWatcher = require('./signal')
const middleware = require('./middleware')

const logger = require('./utils/proc-log')
const promiseOrCallback = require('./utils/promiseOrCallback')

/**
 * */
function Networking () {
  /**
   * @type {Server[]}
   * */
  this.servers = []
  this.options = {
    signals: ['SIGINT', 'SIGQUIT', 'SIGUSR2', 'SIGTERM'],
    shutdownTimeout: 3000
  }

  this.createServer()

  this.signalWatcher = new SignalWatcher({ signals: this.options.signals, listener: this.shutdown.bind(this) })
  this.$isShuttingDown = false

  /**
   * @type {Closure[]}
   * */
  this.closures = []
}

/**
 *
 * */
Networking.prototype.STATES = Server.STATES

/**
 *
 * */
Networking.prototype.middleware = middleware

/**
 * */
Networking.prototype.set = function (key, value) {
  if (arguments.length === 1) {
    return this.options[key]
  }

  this.options[key] = value

  // If we're told to not exit on signal then noop the signal
  if (key === 'exitOnSignal' && !!value) {
    this.signalWatcher = new SignalWatcher({ signals: this.options.signals, listener: () => { } })
  }

  return this
}

/**
 * */
Networking.prototype.get = Networking.prototype.set

/**
 * @param {Function} [listener]
 * @param {number|string|Function} [portOrCallback]
 * @param {Function} [callback]
 * */
Networking.prototype.createServer = function (listener, portOrCallback, callback) {
  const server = new Server({})
  this.servers.push(server)

  // Private fall through for servers that will call listen separately
  if (arguments.length === 0) return server

  return server.listen(listener, portOrCallback, callback)
}

/**
 * @param {Function} listener
 * @param {number|string|Function} [portOrCallback]
 * @param {Function} [callback]
 * */
Networking.prototype.listen = function (listener, portOrCallback, callback) {
  const server = this.server
  this.signalWatcher.listen()
  return server.listen(listener, portOrCallback, callback)
}

/**
 * Close
 * */

// Could be better so we remove the server from the servers array??
Networking.prototype.close = function (callback) {
  const close = (server) => new Promise((resolve, reject) => {
    server.close((err) => {
      if (err) return reject(err)
      return resolve(null)
    })
  })

  return promiseOrCallback(callback, cb => {
    return Promise.all(this.servers.map(close))
      .then(() => cb(null))
      .catch(cb)
  })
}

/**
 * Add a closure to be called when shutting down
 *
 * @param {Function} fn
 * */
Networking.prototype.closure = function (fn) {
  this.closures.push(new Closure(fn))
}

/**
 * Shutdown
 * */

/**
 * */
Networking.prototype.shutdown = function (cause) {
  if (!cause) {
    cause = 'manual'
  }

  logger.warn('networking.shutdown', 'shutdown caused by: %s', cause)
  logger.verbose('networking.shutdown', 'this will cause `process.exit` to be called')

  // No point exiting twice
  if (this.$isShuttingDown) return

  let failed = false
  this.$isShuttingDown = true

  // No point listening for more signals
  this.signalWatcher.unlisten()

  logger.notice('networking.shutdown', 'shutting down')

  /**
   * This still isn't perfect. But is better
   * */

  const closure = () => {
    // Since closure gets called twice, only run those that haven't been ran yet
    const closures = this.closures.filter((closure) => !closure.hasRan())
    logger.verbose('network.shutdown.closure', 'calling shutdown queue: %d', closures.length)

    // Maybe all settled here so we can log all the errors in aggregation
    return Promise.all(closures.map((closure) => new Promise((resolve, reject) => {
      closure.run((err) => {
        if (err) return reject(err)
        resolve()
      })
    })))
  }

  setTimeout(() => {
    logger.error('networking.shutdown.timeout', 'could not shutdown connections in time (%d)', this.options.shutdownTimeout)

    // Run any aux shutdowns here
    closure().catch((err) => logger.error('networking.shutdown.timeout', 'closure failure: %s', err.message))
      .finally(() => {
        process.nextTick(() => {
          process.exit(1)
        })
      })
  }, this.options.shutdownTimeout).unref()

  // run them parallel
  // or we'll hit the timeout
  Promise.all([this.close(), closure()]).catch((error) => {
    logger.error('network.shutdown', 'failure on exit: %s', error.message)
    failed = true
  }).then(() => {
    logger.notice('networking.shutdown', 'i guess this is the end...')
    process.nextTick(() => {
      process.exit(failed ? 1 : 0)
    })
  })
}

/**
 * The default server, the one the service will be running
 *
 * @memberOf Networking
 * @property {Server} server
 * @public
 * */
Networking.prototype.__defineGetter__('server', function () {
  return this.servers[0]
})

/**
 * */
Networking.prototype.__defineSetter__('server', function (v) {
  if (v instanceof Server) {
    this.servers[0] = v
  }
})

/**
 *
 * */
Networking.prototype.Networking = Networking

/**
 *
 * */
Networking.prototype.Server = Server

/**
 * */
module.exports = exports = new Networking()

