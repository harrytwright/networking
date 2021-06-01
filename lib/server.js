/**
 * For the closing http-terminator was shelled out for 0.0.1.
 * This is purely for personal reasons, so I can keep all
 * closing in house as the nature and way things shutdown
 * may change.
 * @see https://github.com/gajus/http-terminator
 * */

/**
 * @typedef {Object} ServerOptions
 *
 * @property {Boolean} [tls=false]
 * */

const http = require('http')
const util = require('util')
const EventEmitter = require('events').EventEmitter

const delay = require('delay')

const port = require('./utils/port')
const logger = require('./utils/proc-log')
const promiseOrCallback = require('./utils/promiseOrCallback')

let id = 0

/**
 * @enum {string} STATES
 * */
const STATES = {
  closed: 'closed',
  connecting: 'connecting',
  connected: 'connected',
  disconnected: 'disconnected',
  disconnecting: 'disconnecting'
}

const _server = Symbol('_server')

/**
 * Create a new server object
 *
 * @param {ServerOptions} opts
 * @class
 * */
class Server extends EventEmitter {
  constructor (opts) {
    super()

    /**
     * @type {module:http.Server|undefined}
     * @private
     * */
    this[_server] = undefined

    /**
     * @type {Set<module:net.Socket>}
     * @private
     * */
    this.$sockets = new Set()

    /**
     * @type {STATES}
     * @private
     * */
    this._readyState = STATES.disconnected

    /**
     * @type {Boolean}
     * @private
     * */
    this._closeCalled = false

    /**
     * @type {Boolean}
     * @private
     * */
    this._hasOpened = false

    /**
     * @type {number}
     * */
    this.id = id++
  }

  /**
   * @protected
   * */
  getConnections (callback) {
    return promiseOrCallback(callback, (cb) => {
      if (!this[_server])
        cb(new Error('Server is not running'))
      return this[_server].getConnections(cb)
    })
  }

  /**
   * Start the http server with a custom listener and port
   *
   * @param {Function} listener
   * @param {number|string|Function} [portOrCallback]
   * @param {Function} [callback]
   *
   * @returns {Promise<Server>|null}
   *
   * @api public
   * */
  listen (listener, portOrCallback, callback) {
    if (typeof portOrCallback === 'function') {
      callback = portOrCallback
      portOrCallback = null
    }

    let _port = port.normalise(portOrCallback)
    if (!_port) {
      _port = port.normalise(port.random())
      logger.warn('network.createSever', 'No assigned port, so %d was generated', _port)
    }

    return this._serve(listener, _port, callback)
  }

  /**
   * The nitty gritty part of listen where
   * we serve the http server
   *
   * @param {Function} listener
   * @param {number} port
   * @param {Function} [callback]
   *
   * @returns {Promise<Server>|null}
   *
   * @private
   * */
  _serve (listener, port, callback) {
    if (this.readyState === STATES.connecting || this.readyState === STATES.connected) {
      if (typeof callback === 'function') {
        // handle this
      }
      return Promise.resolve(this)
    }

    this.readyState = STATES.connecting
    this._closeCalled = false

    const _this = this
    /**
     * This is a promise because it should be resolved if someone
     * is trying to listen and it's already listening they should
     * get the correct response/callback??
     * */
    const serve = new Promise((resolve, reject) => {
      if ('set' in listener) {
        listener.set('port', port)
      }

      const server = http.createServer(listener)
      server.listen(port)

      _this[_server] = server
      server.once('listening', () => {
        _this.port = port
        _handleServer(_this, server)
        return resolve(_this)
      })

      server.once('error', (err) => {
        _this.readyState = STATES.disconnected
        return reject(err)
      })
    })

    return promiseOrCallback(callback, (cb) => {
      serve.then((res) => cb(null, res)).catch(cb)
    }, _this)
  }

  /**
   * Close the server connection
   * @param {Function} [callback]
   * @return {Promise|null}
   * @api public
   * */
  close (callback) {
    return promiseOrCallback(callback, cb => {
      return this._close(cb)
    })
  }

  /**
   * Handles closing the server
   *
   * @param {Function} callback
   * @api private
   */
  _close (callback) {
    const _this = this
    this._closeCalled = true

    switch (this.readyState) {
      case STATES.disconnected:
        callback()
        break

      case STATES.connected:
        this.readyState = STATES.disconnecting
        this._doClose(function (err) {
          if (err) {
            return callback(err)
          }
          _this.onClose()
          callback(null)
        })

        break
      case STATES.connecting:
        this.once('open', function () {
          _this.close(callback)
        })
        break

      case STATES.disconnecting:
        this.once('close', function () {
          callback()
        })
        break
    }

    return this
  }

  /**
   * Called when the connection closes
   *
   * @api private
   */
  onClose () {
    this.readyState = STATES.disconnected
    this.emit('close')
  }

  /**
   * The terminator of the server
   *
   * This will be worked on to work better, with better
   * graceful and forceful exiting. Previously there would
   * be a `Error: socket hang up` that I couldn't catch hence
   * the sending the close now. Will look at some sort
   * of maybe race to either complete the standard closure
   * before force is involved and log out which??
   *
   * Maybe
   *
   * @see the file header for more
   * @private
   * */
  _doClose (callback) {
    /**
     * @param {module:net.Socket} socket
     * */
    const destroySocket = (socket) => {
      const serverResponse = socket._httpMessage

      if (serverResponse) {
        if (!serverResponse.headersSent) {
          serverResponse.setHeader('connection', 'close')
        }

        serverResponse.end()
      }

      socket.destroy()

      this.$sockets.delete(socket)
    }

    this[_server].on('request', (req, res) => {
      if (!res.headersSent) {
        res.setHeader('connection', 'close')
      }
    })

    for (const socket of this.$sockets) {
      const serverResponse = socket._httpMessage

      if (serverResponse) {
        if (!serverResponse.headersSent)
          serverResponse.setHeader('connection', 'close')
        continue
      }

      destroySocket(socket)
    }

    if (this.$sockets.size) {
      const exit = async (callback) => {
        await delay(150)

        for (const socket of this.$sockets) {
          destroySocket(socket)
        }

        return this[_server].close(callback)
      }

      return exit(callback)
    }

    return this[_server].close(callback)
  }

  /**
   * Set the `net.Server` instance that we manage. This is useful for
   * any metrics or healthcheck dependencies that create there own
   * server that we would not rewrite
   *
   * ```javascript
   * const metric = await require('metric-example').listen(8000)
   *
   * const server = Server().setHTTP(metric)
   *
   * //
   *
   * server.close(...)
   * ```
   *
   * @param {module:http.Server} server
   * @throws
   * @return {Server} this
   * */
  setHTTP (server) {
    if (!(server instanceof http.Server)) {
      // throw
      process.emitWarning(`if this [${server || 'N/A'}] is a {https|net}.Server these are not available yet`)
      throw new Error('Must call `setHTTP()` with a valid `http.Server`')
    }

    if (this[_server] !== undefined || this.readyState !== STATES.disconnected) {
      throw new Error('Cannot call `setHTTP()` on a server that is already running.')
    }

    if (!server.listening) {
      throw new Error('Cannot call `setHTTP()` a `http.Server` that isn\'t running.')
    }

    this[_server] = server
    _handleServer(this, server)
    return this
  }
}

util.inherits(Server, EventEmitter)

/**
 * Connection ready state
 *
 * - 0 = disconnected
 * - 1 = connected
 * - 2 = connecting
 * - 3 = disconnecting
 *
 * Each state change emits its associated event name.
 *
 * ####Example
 *
 *     conn.on('connected', callback);
 *     conn.on('disconnected', callback);
 *
 * @property readyState
 * @memberOf Server
 * @instance
 * @api public
 */
Object.defineProperty(Server.prototype, 'readyState', {
  get: function () {
    return this._readyState
  },
  set: function (val) {
    if (!(val in STATES)) {
      throw new Error('Invalid connection state: ' + val)
    }

    if (this._readyState !== val) {
      this._readyState = val

      if (STATES.connected === val) {
        this._hasOpened = true
      }

      this.emit(STATES[val])
    }
  }
})

/**
 * The port that is being listened on
 *
 * @property port
 * @memberOf Server
 * @instance
 * @api public
 */
Object.defineProperty(Server.prototype, 'port', {
  configurable: true,
  enumerable: true,
  writable: true
})

/**
 * Add all the event listeners and callbacks for when the
 * server is live.
 *
 * Separated out as may look at creating a `Server` with a http
 * server already running so they're in house. i.e for metrics etc
 *
 * @param {Server||EventEmitter} srv
 * @param {module:net.Server} http
 * */
function _handleServer (srv, http) {
  http.on('connection', socket => {
    if (srv._closeCalled) {
      socket.destroy()
    } else {
      srv.$sockets.add(socket)
      socket.once('close', () => {
        srv.$sockets.delete(socket)
      })
    }
  })

  srv.readyState = STATES.connected
  srv.emit('open')
}

/*!
 * Module exports.
 */
Server.STATES = STATES
module.exports = Server
