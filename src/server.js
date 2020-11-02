// /**
//  * For the closing http-terminator was shelled out for 0.0.1.
//  * This is purely for personal reasons, so I can keep all
//  * closing in house as the nature and way things shutdown
//  * may change.
//  * @see https://github.com/gajus/http-terminator
//  * */
//
// const http = require('http')
// const https = require('https')
// const EventEmitter = require('events').EventEmitter;
//
// let id = 0;
//
// const STATES = {
//   closed: 'closed',
//   connecting: 'connecting',
//   connected: 'connected',
//   disconnected: 'disconnected',
//   disconnecting: 'disconnecting'
// }
//
// const _server = Symbol('_server')
//
// function Server({ tls = false }) {
//   this[_server] = void 0
//   this.$sockets = new Set()
//   this._readyState = STATES.disconnected;
//   this._closeCalled = false;
//   this._hasOpened = false;
//   this.id = id++;
// }
//
// Server.prototype.__proto__ = EventEmitter.prototype;
//
// /**
//  * Connection ready state
//  *
//  * - 0 = disconnected
//  * - 1 = connected
//  * - 2 = connecting
//  * - 3 = disconnecting
//  *
//  * Each state change emits its associated event name.
//  *
//  * ####Example
//  *
//  *     conn.on('connected', callback);
//  *     conn.on('disconnected', callback);
//  *
//  * @property readyState
//  * @memberOf Server
//  * @instance
//  * @api public
//  */
// Object.defineProperty(Server.prototype, 'readyState', {
//   get: function () {
//     return this._readyState;
//   },
//   set: function(val) {
//     if (!(val in STATES)) {
//       throw new Error('Invalid connection state: ' + val);
//     }
//
//     if (this._readyState !== val) {
//       this._readyState = val;
//
//       if (STATES.connected === val) {
//         this._hasOpened = true;
//       }
//
//       this.emit(STATES[val]);
//     }
//   }
// })
//
// /**
//  * The port that is being listened on
//  *
//  * @property port
//  * @memberOf Server
//  * @instance
//  * @api public
//  */
// Object.defineProperty(Server.prototype, 'port', {
//   configurable: true,
//   enumerable: true,
//   writable: true
// });
//
// /**
//  * Start the http server with a custom listener and port
//  *
//  * @param {Function} listener
//  * @param {number|string} port
//  * @param {Function} [callback]
//  * @returns {Server} this
//  * @api public
//  * */
// Server.prototype.listen = function (listener, port, callback) {
//   return this._serve(listener, port, callback)
// }
//
// /**
//  * The nitty gritty part of listen where
//  * we serve the http server
//  *
//  * @private
//  * */
// Server.prototype._serve = function (listener, port, callback) {
//   if (this.readyState === STATES.connecting || this.readyState === STATES.connected) {
//     if (typeof callback === 'function') {
//       // handle this
//     }
//     return this
//   }
//
//   this.readyState = STATES.connecting;
//   this._closeCalled = false;
//
//   const _this = this;
//   /**
//    * This is a promise because it should be resolved if someone
//    * is trying to listen and it's already listening they should
//    * get the correct response/callback??
//    * */
//   const serve = new Promise((resolve, reject) => {
//     if ('set' in listener) {
//       listener.set('port', port)
//     }
//
//     const server = http.createServer(listener)
//     server.listen(port)
//
//     _this[_server] = server
//     server.once('listening', () => {
//       _this.port = port
//       _handleServer(_this, server)
//       return resolve(_this)
//     })
//
//     server.once('error', (err) => {
//       _this.readyState = STATES.disconnected
//       return reject(err)
//     })
//   })
//
//   serve.then((res) => callback(null, res)).catch(callback)
//
//   return this;
// }
//
// /**
//  * Add all the event listeners and callbacks for when the
//  * server is live.
//  *
//  * Separated out as may look at creating a `Server` with a http
//  * server already running so they're in house. i.e for metrics etc
//  *
//  * @param {Server||EventEmitter} srv
//  * @param {module:net.Server} http
//  * */
// function _handleServer(srv, http) {
//   http.on('connection', socket => {
//     if (srv._closeCalled) {
//       socket.destroy()
//     } else {
//       srv.$sockets.add(socket);
//       socket.once('close', () => {
//         srv.$sockets.delete(socket);
//       });
//     }
//   })
//
//   srv.readyState = STATES.connected
//   srv.emit('open')
// }
//
// /**
//  * Close the server connection
//  * @param {Function} callback
//  * @api public
//  * */
// Server.prototype.close = function (callback) {
//   return this._close(callback)
// }
//
// /**
//  * Handles closing the server
//  *
//  * @param {Function} callback
//  * @api private
//  */
// Server.prototype._close = function(callback) {
//   const _this = this;
//   this._closeCalled = true;
//
//   switch (this.readyState) {
//     case STATES.disconnected:
//       callback();
//       break;
//
//     case STATES.connected:
//       this.readyState = STATES.disconnecting;
//       this._doClose(function(err) {
//         if (err) {
//           return callback(err);
//         }
//         _this.onClose();
//         callback(null);
//       });
//
//       break;
//     case STATES.connecting:
//       this.once('open', function() {
//         _this.close(callback);
//       });
//       break;
//
//     case STATES.disconnecting:
//       this.once('close', function() {
//         callback();
//       });
//       break;
//   }
//
//   return this
// }
//
// /**
//  * Called when the connection closes
//  *
//  * @api private
//  */
// Server.prototype.onClose = function() {
//   this.readyState = STATES.disconnected;
//   this.emit('close');
// };
//
// /**
//  * The terminator of the server
//  *
//  * @see the file header for more
//  * @private
//  * */
// Server.prototype._doClose = function (callback) {
//   const destroySocket = socket => {
//     socket.destroy();
//     this.$sockets.delete(socket);
//   }
//
//
//   this[_server].on('request', (req, res) => {
//     if (!res.headersSent) {
//       res.setHeader('connection', 'close');
//     }
//   });
//
//   for (const socket of this.$sockets) {
//     const serverResponse = socket._httpMessage;
//
//     if (serverResponse) {
//       if (!serverResponse.headersSent) serverResponse.setHeader('connection', 'close');
//       continue;
//     }
//
//     destroySocket(socket);
//   }
//
//   return this[_server].close(callback)
// }
//
// /**
//  * Set the `net.Server` instance that we manage. This is useful for
//  * any metrics or healthcheck dependencies that create there own
//  * server that we would not rewrite
//  *
//  * ```javascript
//  * const metric = await require('metric-example').listen(8000)
//  *
//  * const server = Server().setHTTP(metric)
//  *
//  * //
//  *
//  * server.close(...)
//  * ```
//  *
//  * @param {module:net.Server} server
//  * @throws
//  * @return {Server} this
//  * */
// Server.prototype.setHTTP = function (server) {
//   if (!(server instanceof http.Server)) {
//     // throw
//   }
//
//   if (this[_server] !== undefined || this.readyState !== STATES.disconnected) {
//     // throw
//   }
//
//   if (!server.listening) {
//     // throw
//   }
//
//   _handleServer(this, server)
//   return this
// }
//
// /*!
//  * Module exports.
//  */
// Server.STATES = STATES
// module.exports = Server
