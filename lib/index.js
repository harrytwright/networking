const Server = require('./server')
const SignalWatcher = require('./signal')

const logger = require('./utils/proc-log')
const promiseOrCallback = require('./utils/promiseOrCallback')

function Networking() {
  this.servers = []
  this.options = {
    signals: ['SIGINT', 'SIGQUIT', 'SIGUSR2', 'SIGTERM'],
    shutdownTimeout: 3000
  }

  this.createServer()

  this.signalWatcher = new SignalWatcher({ signals: this.options.signals, listener: this.shutdown.bind(this) })
  this.$isShuttingDown = false
}

Networking.prototype.STATES = Server.STATES

Networking.prototype.set = function (key, value) {
  if (arguments.length === 1) {
    return this.options[key]
  }

  this.options[key] = value

  // If we're told to not exit on signal then noop the signal
  if (key === 'exitOnSignal' && !value) {
    this.signalWatcher = new SignalWatcher({ signals: this.options.signals, listener: () => { } })
  }

  return this
}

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
 * Shutdown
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

  setTimeout(() => {
    logger.error('networking.shutdown.timeout', 'could not shutdown connections in time (%d)', this.options.shutdownTimeout)

    // Run any aux shutdowns here

    process.nextTick(() => {
      process.exit(1)
    })
  }, this.options.shutdownTimeout).unref()

  this.close().catch((error) => {
    logger.error('network.shutdown', 'failure on exit: %s', error.message)
    failed = true
  }).finally(() => {
    logger.notice('networking.shutdown', 'i guess this is the end...')
    process.nextTick(() => {
      process.exit(failed ? 1 : 0);
    });
  })
}

/**
 * The default server, the one the service will be running
 *
 * @memberOf Networking
 * @property {Server} server
 * @public
 * */
Networking.prototype.__defineGetter__('server', function() {
  return this.servers[0];
});

Networking.prototype.__defineSetter__('server', function(v) {
  if (v instanceof Server) {
    this.servers[0] = v;
  }
});


module.exports = new Networking()

// Server.prototype._shutdown = function (signal, error, fn) {
//   // Just for an idea for log aggregation
//   exitID = nanoid()
//   logger.warn('network.shutdown', { cause: signal, exitID }, 'shutdown caused by: %s', signal)
//
//   // Clean this up to log at an external source or get more details
//   if (error) {
//     // Log out the error details
//     if (error.code === 'EADDRINUSE') {
//       logger.error('network.shutdown', { exitID, port: error.port, addr: error.address, code: error.code }, '%s', error.message)
//     }
//
//     if (this._state !== STATES.OPEN) {
//       logger.warn('network.shutdown', { exitID }, 'error before server had started, closing down')
//       return process.exit(1)
//     }
//   }
//
//   let counter = 0
//   let failed = false
//
//   /**
//    * Clean up the HTTP connections
//    * */
//   const cleanupHTTP = () => new Promise((resolve, reject) => {
//     Object.keys(this.connections).forEach((key) => {
//       counter++
//       this._destroy(this.connections[key])
//     })
//
//     logger.verbose('network.shutdown.http.cleanup', { exitID }, 'connections destroyed: %d', counter)
//     logger.verbose('network.shutdown.http.cleanup', { exitID }, 'connection counter: %d', this.connectionCounter)
//
//     this[_server].close(err => {
//       if (err) return reject(err)
//       resolve()
//     })
//   })
//
//   /**
//    * Clean up any functions, here it we handle any database or
//    * client connections and close those up
//    * */
//   const cleanupFunctions = () => new Promise((resolve, reject) => {
//     logger.verbose('network.shutdown.externals', { exitID }, 'calling shutdown queue: %d', this._shutdownFunctions.length)
//     for (let i = 0; i < this._shutdownFunctions.length; i++) {
//       const fn = this._shutdownFunctions[i]
//       try {
//         fn(signal)
//       } catch (err) {
//         reject(err)
//       }
//     }
//     resolve()
//   })
//
//   // If close failed
//   const exit = (promise) => promise.catch(err => {
//     logger.error('network.shutdown.exit', { exitID }, 'failure on exit: %s', err.message, err)
//     failed = true
//     fn(err)
//   })
//
//   if (!this.isShuttingDown) {
//     this.isShuttingDown = true
//     logger.notice('network.shutdown', { exitID }, 'shutting down')
//
//     let timeout = 3000
//     setTimeout(() => {
//       logger.warn('network.shutdown.timeout', { exitID }, 'could not close connections in time (%d), forcefully shutting down')
//
//       cleanupFunctions().then(() => {
//         this._state = STATES.CLOSED
//
//         process.nextTick(() => {
//           process.exit(1);
//         });
//       })
//     }, timeout).unref();
//
//     exit(cleanupHTTP()).then(() => cleanupFunctions()).finally(() => {
//       this._state = STATES.CLOSED
//
//       process.nextTick(() => {
//         process.exit(failed ? 1 : 0);
//       });
//     })
//   }
// }
