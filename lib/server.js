/**
 * networking is a bunch of utility functions to simplify the
 * creation of the microservices, they will all start the same
 * with the same middleware, signal catching, and error handling
 * */

// TODO: Re-write this with better listen and error handling

const http = require('http')
const inherits = require('util').inherits
const { EventEmitter } = require('events')

const { nanoid } = require('nanoid')

const logger = require('./utils/proc-log')

let exitID;

const STATES = {
  CLOSED: 'closed',
  OPENING: 'opening',
  OPEN: 'open'
}

function NBound(min, max) {
  this.min = min
  this.max = max
}

const GLOBAL_CONSTANTS = {
  PORT_RANGE: new NBound(30000, 39999)
}

const _server = Symbol('_server')
function Server(options = {}) {
  EventEmitter.call(Server)

  if (!('signals' in options)) options.signals = ['SIGINT', 'SIGQUIT', 'SIGUSR2', 'SIGTERM']

  if (!('portRange' in options)) options.portRange = GLOBAL_CONSTANTS.PORT_RANGE

  this.options = options

  this._state = STATES.OPENING

  this[_server] = void 0

  this.isShuttingDown = false
  this._shutdownFunctions = []

  this.connections = { }
  this.connectionCounter = 0;

  /**
   * Handle gracefully shutting down applications
   * */
  this.on('open', () => this._init())

  options.signals.forEach((signal) => {
    process.on(signal, function() {
      logger.warn('signalProcessingThread', { signal }, 'signal received: %s', signal)
      this._shutdown(signal)
    }.bind(this))
  })

  process.on('exit', function (code) {
    logger.notice('signalProcessingThread', { code, exitID }, 'closed with code: %d', code)
  })

  this.close = this.close.bind(this)
  this.listen = this.listen.bind(this)
}

/*
 * Inherits from EventEmitter.
 */

inherits(Server, EventEmitter)

/**
 *
 * */
Server.STATES = STATES

/***
 *
 * INITIALISATION HELPERS
 *
 * */

Server.prototype._init = function () {
  // Destroy the socket once used
  this[_server].on('request', function (req, res) {
    req.socket._isIdle = false;

    res.on('finish', () => {
      req.socket._isIdle = true;
      this._destroy(req.socket);
    });
  }.bind(this))

  // Add and save the connection
  this[_server].on('connection', function (socket) {
    let id = this.connectionCounter++
    socket._isIdle = true
    socket._connectionId = id;
    this.connections[id] = socket;

    socket.on('close', () => {
      delete this.connections[id];
    });
  }.bind(this))
}

Server.prototype._destroy = function(socket) {
  if (socket._isIdle && this.isShuttingDown) {
    socket.destroy();
    delete this.connections[socket._connectionId];
  }
}

/***
 *
 * LISTENING
 *
 * */

Server.prototype.listen = function (service, port, addr) {
  if ((!!addr || addr === "") && process.env.LISTEN_ADDR) {
    addr = process.env.LISTEN_ADDR
  }

  port = normalizePort(port)

  if (!port) {
    port = normalizePort(getRandomInt(this.options.portRange.min, this.options.portRange.max))
    logger.warn('network.start', `No assigned port, so %s was generated`, port)
  }

  service.set('port', port)
  return this._serve(service, port, addr)
}

Server.prototype._serve = function (service, port, addr) {
  const server = http.createServer(service)
  server.listen(port, addr)

  /**
   * Wait for the listen event
   *
   * Once we have that set everything to open
   * and tell any listeners to use that we're
   * open
   * */
  server.once('listening', function () {
    logger.verbose('network.listen', 'connection opened')

    this._state = STATES.OPEN
    this[_server] = server

    this.emit('open', server)
  }.bind(this))

  /**
   * Listen for any errors on creation
   * */
  server.on('error', function(e) {
    this._state = STATES.CLOSED
    this.emit('error-opening', e)
  }.bind(this))

  return this
}

/***
 *
 * CLOSING
 *
 * */

/**
 * Add a cleanup function
 * */
Server.prototype.use = function (fn) {
  if (this.isShuttingDown) return
  this._shutdownFunctions.push(fn)
}

/**
 * Close the server
 * */
Server.prototype.close = function (error, fn) {
  if (typeof error === 'function') {
    fn = error
    error = null
  }
  return this._shutdown(error ? 'error' : 'manual', error, fn)
}

/**
 * This is for tests only
 *
 * Will not exit out
 *
 * @package
 * */
Server.prototype._close = function (fn) {
  this[_server].close(function() {
    this._state = STATES.CLOSED
    fn(...arguments)
  }.bind(this))
}

Server.prototype._shutdown = function (signal, error, fn) {
  // Just for an idea for log aggregation
  exitID = nanoid()
  logger.warn('network.shutdown', { cause: signal, exitID }, 'shutdown caused by: %s', signal)

  // Clean this up to log at an external source or get more details
  if (error) {
    // Log out the error details
    if (error.code === 'EADDRINUSE') {
      logger.error('network.shutdown', { exitID, port: error.port, addr: error.address, code: error.code }, '%s', error.message)
    }

    if (this._state !== STATES.OPEN) {
      logger.warn('network.shutdown', { exitID }, 'error before server had started, closing down')
      return process.exit(1)
    }
  }

  let counter = 0
  let failed = false

  /**
   * Clean up the HTTP connections
   * */
  const cleanupHTTP = () => new Promise((resolve, reject) => {
    Object.keys(this.connections).forEach((key) => {
      counter++
      this._destroy(this.connections[key])
    })

    logger.verbose('network.shutdown.http.cleanup', { exitID }, 'connections destroyed: %d', counter)
    logger.verbose('network.shutdown.http.cleanup', { exitID }, 'connection counter: %d', this.connectionCounter)

    this[_server].close(err => {
      if (err) return reject(err)
      resolve()
    })
  })

  /**
   * Clean up any functions, here it we handle any database or
   * client connections and close those up
   * */
  const cleanupFunctions = () => new Promise((resolve, reject) => {
    logger.verbose('network.shutdown.externals', { exitID }, 'calling shutdown queue: %d', this._shutdownFunctions.length)
    for (let i = 0; i < this._shutdownFunctions.length; i++) {
      const fn = this._shutdownFunctions[i]
      try {
        fn(signal)
      } catch (err) {
        reject(err)
      }
    }
    resolve()
  })

  // If close failed
  const exit = (promise) => promise.catch(err => {
    logger.error('network.shutdown.exit', { exitID }, 'failure on exit: %s', err.message, err)
    failed = true
    fn(err)
  })

  if (!this.isShuttingDown) {
    this.isShuttingDown = true
    logger.notice('network.shutdown', { exitID }, 'shutting down')

    let timeout = 3000
    setTimeout(() => {
      logger.warn('network.shutdown.timeout', { exitID }, 'could not close connections in time (%d), forcefully shutting down')

      cleanupFunctions().then(() => {
        this._state = STATES.CLOSED

        process.nextTick(() => {
          process.exit(1);
        });
      })
    }, timeout).unref();

    exit(cleanupHTTP()).then(() => cleanupFunctions()).finally(() => {
      this._state = STATES.CLOSED

      process.nextTick(() => {
        process.exit(failed ? 1 : 0);
      });
    })
  }
}


/**
 * Then
 *
 * @param {Function} [fn] - callback
 */
Server.prototype.then = function (fn) {
  return new Promise(function (resolve, reject) {
    this.once('open', resolve)
    this.once('error-opening', reject)
  }.bind(this)).then(fn.bind(null, this))
}

/**
 * Catch
 *
 * @param {Function} [fn] - callback
 */
Server.prototype.catch = function (fn) {
  return new Promise(function (resolve) {
    this.once('error-opening', resolve)
  }.bind(this)).then(fn.bind(null))
}

module.exports = Server

/**
 * Normalize a port into a number, string, or false.
 */
function normalizePort(val) {
  const port = parseInt(val, 10);

  if (isNaN(port)) {
    // named pipe
    return val;
  }

  if (port >= 0) {
    // port number
    return port;
  }

  return false;
}

function getRandomInt (min, max) {
  min = Math.ceil(min)
  max = Math.floor(max)
  return Math.floor(Math.random() * (max - min) + min) // The maximum is exclusive and the minimum is inclusive
}
