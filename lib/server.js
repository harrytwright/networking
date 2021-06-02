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

// eslint-disable-next-line
const net = require('net')
const http = require('http')
const EventEmitter = require('events')

const delay = require('delay')

const port = require('./utils/port')
const logger = require('./utils/proc-log')
const promiseOrCallback = require('./utils/promiseOrCallback')

let id = 0

/**
 * @typedef {string} STATE
 * */

/**
 * @typedef {Object} STATES
 *
 * @property {STATE} closed
 * @property {STATE} connecting
 * @property {STATE} connected
 * @property {STATE} disconnected
 * @property {STATE} disconnecting
 * */

/**
 * Server states
 *
 * @type {STATES}
 * @readonly
 * */
const SEVER_STATES = {
  closed: 'closed',
  connecting: 'connecting',
  connected: 'connected',
  disconnected: 'disconnected',
  disconnecting: 'disconnecting'
}

const _server = Symbol('_server')

/**
 * Simple server wrapper
 *
 * @class
 * @public
 * @extends EventEmitter
 * */
class Server extends EventEmitter {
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
   * @type {STATE}
   *
   * @api public
   */
  get readyState () {
    return this._readyState
  }

  /**
   * Set the connection ready state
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
   * @param {STATE} arg
   *
   * @api public
   */
  set readyState (arg) {
    if (!(arg in Server.STATES)) {
      throw new Error('Invalid connection state: ' + arg)
    }

    if (this._readyState !== arg) {
      this._readyState = arg

      if (Server.STATES.connected === arg) {
        this._hasOpened = true
      }

      this.emit(Server.STATES[arg])
    }
  }

  /**
   * The port being used
   *
   * @type {number}
   * */
  get port () {
    return this._port
  }

  /**
   * Set the port
   *
   * @param {number} arg
   * */
  set port (arg) {
    this._port = arg
  }

  /**
   * Create a new server object
   *
   * @param {ServerOptions} opts
   * */
  constructor (opts) {
    super()

    /**
     * @type {module:http.Server|undefined}
     * @private
     * */
    this[_server] = undefined

    /**
     * @type {Set<net.Socket>}
     * @package
     * */
    this.$sockets = new Set()

    /**
     * @type {STATE}
     * @private
     * */
    this._readyState = Server.STATES.disconnected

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

    /**
     * @type {number|undefined}
     * @private
     * */
    this._port = undefined
  }

  /**
   * @protected
   * */
  getConnections (callback) {
    return promiseOrCallback(callback, (cb) => {
      if (!this[_server]) cb(new Error('Server is not running'))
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
    if (this.readyState === Server.STATES.connecting || this.readyState === Server.STATES.connected) {
      if (typeof callback === 'function') {
        // handle this
      }
      return Promise.resolve(this)
    }

    this.readyState = Server.STATES.connecting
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
        _this.readyState = Server.STATES.disconnected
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
   * @public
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
   * @private
   */
  _close (callback) {
    const _this = this
    this._closeCalled = true

    switch (this.readyState) {
      case Server.STATES.disconnected:
        callback()
        break

      case Server.STATES.connected:
        this.readyState = Server.STATES.disconnecting
        this._doClose(function (err) {
          if (err) {
            return callback(err)
          }
          _this.onClose()
          callback(null)
        })

        break
      case Server.STATES.connecting:
        this.once('open', function () {
          _this.close(callback)
        })
        break

      case Server.STATES.disconnecting:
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
   * @private
   */
  onClose () {
    this.readyState = Server.STATES.disconnected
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
     * @param {net.Socket} socket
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
        if (!serverResponse.headersSent) serverResponse.setHeader('connection', 'close')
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
   * @param {http.Server} server
   * @throws
   * @return {Server} this
   * */
  setHTTP (server) {
    if (!(server instanceof http.Server)) {
      // throw
      process.emitWarning(`if this [${server || 'N/A'}] is a {https|net}.Server these are not available yet`)
      throw new Error('Must call `setHTTP()` with a valid `http.Server`')
    }

    if (this[_server] !== undefined || this.readyState !== Server.STATES.disconnected) {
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

/**
 * Add all the event listeners and callbacks for when the
 * server is live.
 *
 * Separated out as may look at creating a `Server` with a http
 * server already running so they're in house. i.e for metrics etc
 *
 * @param {Server} srv
 * @param {http.Server} http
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

  srv.readyState = Server.STATES.connected
  srv.emit('open')
}

/**
 * @type {STATES}
 * */
Server.STATES = SEVER_STATES

/*!
 * Module exports.
 */
module.exports = exports = { Server }
