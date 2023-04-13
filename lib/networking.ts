// const { Server } = require('../lib/server')
// const { Closure } = require('../lib/closure')
// const { SignalWatcher } = require('../lib/signal')
//
// const logger = require('../lib/utils/proc-log')
// const promiseOrCallback = require('../lib/utils/promiseOrCallback')
//
// /**
//  * Create a new networking object
//  * */
// class Networking {
//   /**
//    * The default server, the one the service will be running
//    *
//    * @property {Server} server
//    * @public
//    * */
//   get server () {
//     return this.servers[0]
//   }
//
//   /**
//    * Setting the default server
//    *
//    * @param {Server} arg
//    * @public
//    * */
//   set server (arg) {
//     if (arg instanceof Server) {
//       this.servers[0] = arg
//     }
//   }
//
//   /**
//    * Networking object, to create more of us
//    *
//    * @constructor
//    * @return {Networking}
//    * */
//   get Networking () {
//     return Networking
//   }
//
//   /**
//    * Server object, passing us down again.
//    *
//    * @constructor
//    * @return {Server}
//    * */
//   get Server () {
//     return Server
//   }
//
//   /**
//    * Create a new networking object
//    * */
//   constructor () {
//     /**
//      * @type {Server[]}
//      * */
//     this.servers = []
//
//     /**
//      * @type {Object}
//      * */
//     this.options = {
//       signals: ['SIGINT', 'SIGQUIT', 'SIGUSR2', 'SIGTERM'],
//       shutdownTimeout: 3000
//     }
//
//     // Create the initial server object
//     this.createServer()
//
//     /**
//      * @type {SignalWatcher}
//      * */
//     this.signalWatcher = new SignalWatcher({ signals: this.options.signals, listener: this.shutdown.bind(this) })
//
//     /**
//      * @type {Boolean}
//      * @private
//      * */
//     this.$isShuttingDown = false
//
//     /**
//      * @type {Closure[]}
//      * @private
//      * */
//     this.closures = []
//   }
//
//   /**
//    * Set the any options
//    *
//    * @param {string} key
//    * @param {any} [value]
//    * */
//   set (key, value) {
//     if (!value) {
//       return this.options[key]
//     }
//
//     this.options[key] = value
//
//     // If we're told to not exit on signal then noop the signal
//     if (key === 'exitOnSignal' && !!value) {
//       this.signalWatcher = new SignalWatcher({ signals: this.options.signals, listener: () => { } })
//     }
//
//     return this
//   }
//
//   /**
//    * Create a new server object
//    *
//    * @param {Function} [listener]
//    * @param {number|string|Function} [portOrCallback]
//    * @param {Function} [callback]
//    *
//    * @return {Promise<Server>|Server|null}
//    * */
//   createServer (listener, portOrCallback, callback) {
//     const server = new Server({})
//     this.servers.push(server)
//
//     // Private fall through for servers that will call listen separately
//     if (arguments.length === 0) { return server }
//
//     return server.listen(listener, portOrCallback, callback)
//   }
//
//   /**
//    * listen on the default server
//    *
//    * @param {Function} listener
//    * @param {number|string|Function} [portOrCallback]
//    * @param {Function} [callback]
//    *
//    * @return {Promise<Server>|null}
//    * */
//   listen (listener, portOrCallback, callback) {
//     const server = this.server
//     this.signalWatcher.listen()
//     return server.listen(listener, portOrCallback, callback)
//   }
//
//   /**
//    * Close all servers
//    *
//    * TODO: Could be better so we remove the server from the servers array??
//    *
//    * @param {Function} [callback]
//    *
//    * @return {?Promise}
//    * */
//   close (callback) {
//     const close = (server) => new Promise((resolve, reject) => {
//       server.close((err) => {
//         if (err) { return reject(err) }
//         return resolve(null)
//       })
//     })
//
//     return promiseOrCallback(callback, cb => {
//       return Promise.all(this.servers.map(close))
//         .then(() => cb(null))
//         .catch(cb)
//     })
//   }
//
//   /**
//    * Add a closure to be called when shutting down
//    *
//    * @param {Function} fn
//    * */
//   closure (fn) {
//     this.closures.push(new Closure(fn))
//   }
//
//   /**
//    * Shutdown
//    * */
//   /**
//    * Shut the server down
//    *
//    * @param {string} [cause]
//    *
//    * */
//   shutdown (cause) {
//     if (!cause) {
//       cause = 'manual'
//     }
//
//     logger.warn('networking.shutdown', 'shutdown caused by: %s', cause)
//     logger.verbose('networking.shutdown', 'this will cause `process.exit` to be called')
//
//     // No point exiting twice
//     if (this.$isShuttingDown) { return }
//
//     let failed = false
//     this.$isShuttingDown = true
//
//     // No point listening for more signals
//     this.signalWatcher.unlisten()
//
//     logger.notice('networking.shutdown', 'shutting down')
//
//     /**
//      * This still isn't perfect. But is better
//      * */
//     const closure = () => {
//       // Since closure gets called twice, only run those that haven't been ran yet
//       const closures = this.closures.filter((closure) => !closure.hasRan())
//       logger.verbose('network.shutdown.closure', 'calling shutdown queue: %d', closures.length)
//
//       // Maybe all settled here so we can log all the errors in aggregation
//       return Promise.all(closures.map((closure) => new Promise((resolve, reject) => {
//         closure.run((err) => {
//           if (err) { return reject(err) }
//           resolve()
//         })
//       })))
//     }
//
//     setTimeout(() => {
//       logger.error('networking.shutdown.timeout', 'could not shutdown connections in time (%d)', this.options.shutdownTimeout)
//
//       // Run any aux shutdowns here
//       closure().catch((err) => logger.error('networking.shutdown.timeout', 'closure failure: %s', err.message))
//         .finally(() => {
//           process.nextTick(() => {
//             process.exit(1)
//           })
//         })
//     }, this.options.shutdownTimeout).unref()
//
//     // run them parallel
//     // or we'll hit the timeout
//     Promise.all([this.close(), closure()]).catch((error) => {
//       logger.error('network.shutdown', 'failure on exit: %s', error.message)
//       failed = true
//     }).then(() => {
//       logger.notice('networking.shutdown', 'i guess this is the end...')
//       process.nextTick(() => {
//         process.exit(failed ? 1 : 0)
//       })
//     })
//   }
// }
//
// /**
//  * Just push the states upwards
//  *
//  * @type {STATES}
//  * */
// Networking.prototype.STATES = Server.STATES
//
// /**
//  * Get any of the options
//  *
//  * @param {string} key
//  * */
// Networking.prototype.get = Networking.prototype.set
//
// module.exports = { Networking }
