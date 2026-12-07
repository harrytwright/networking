/**
 * @note This will not have any tests, as BaseServer is just the TCP but slightly more generic.
 * */

import * as net from 'net'
import { EventEmitter, Abortable } from 'events'

import { JSCallback, JSErrorCallback } from '../types/callback'
import { Optional } from '../types/optional'
import { promiseOrCallback } from '../utils/promise-or-callback'
import { verbose, warn } from '../utils/logger'
import {IServer} from "./interface/server.interface";
import { STATES } from "./enums/states";

export interface ServerOpts {

  shouldEmitConnectionError?: boolean

}

interface BaseServerSlots {
  readyState: STATES
  hasOpened: boolean
  closeCalled: boolean
  sockets: Set<net.Socket>
  opts: ServerOpts
}

// These are for properties that we don't need to be out there at all, should
// never be adjusted by an external force
const internalServerSlots: WeakMap<EventEmitter, BaseServerSlots> = new WeakMap()

let id = 0

/**
 * This is technically an abstract class, allowing for HTTP/HTTPS/HTTP2/TCP servers to be created
 * */
export class BaseServer<
  S extends net.Server = net.Server,
  L extends Function = () => {},
  O extends object = {}
> extends EventEmitter implements IServer<S, L, O> {
  /**
   * Static
   * */

  static STATES = STATES

  /**
   * Properties
   * */

  /**
   * The server ID
   * */
  public id: number

  /**
   * The actual server itself
   * */
  protected server: S | null

  private connectionCounter = 0

  /**
   * Setters/Getters
   * */

  // This will be a port if a port is set
  public get port (): number | null {
    if (typeof this.server?.address() !== 'object') { return null }
    return (this.server.address() as net.AddressInfo).port
  }

  // This is the raw server object, mainly used for supertest
  public get raw (): S | null {
    return this.server
  }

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
  public get readyState (): STATES {
    return internalServerSlots.get(this)!.readyState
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
  protected set readyState (arg: STATES) {
    if (!(arg in STATES)) {
      throw new Error('Invalid connection state: ' + arg)
    }

    if (internalServerSlots.get(this)!.readyState !== arg) {
      internalServerSlots.get(this)!.readyState = arg

      if (STATES.connected === arg) {
        internalServerSlots.get(this)!.hasOpened = true
      }

      this.emit(STATES[arg])
    }
  }

  protected get sockets () {
    return internalServerSlots.get(this)!.sockets
  }

  constructor (opts?: ServerOpts) {
    super()

    this.id = id++

    this.server = null

    internalServerSlots.set(this, {
      readyState: STATES.disconnected,
      hasOpened: false,
      closeCalled: false,
      sockets: new Set(),
      opts: opts ?? { }
    })
  }

  /**
   * Public API
   * */

  address(): net.AddressInfo | string | null {
    if (!this.server)
      throw new Error('Unable to get address for server without a server')

    return this.server.address()
  }

  getConnections (): Promise<number>
  getConnections (callback: JSCallback<number>): void
  /**
   * Asynchronously get the number of concurrent connections on the server. Works when sockets were sent to forks.
   * */
  getConnections (callback?: JSCallback<number>): void | Promise<number> {
    return promiseOrCallback((cb) => {
      if (this.server == null) return cb(new Error('Server is not running'))
      return this.server.getConnections(cb)
    }, callback, this)
  }

  listen (listener: L): Promise<BaseServer<S, L, O>>
  listen (listener: L, opts: O): Promise<BaseServer<S, L, O>>
  listen (listener: L, callback: JSCallback<BaseServer<S, L, O>>): void
  listen (listener: L, opts: O, callback: JSCallback<BaseServer<S, L, O>>): void
  listen (listener: L, opts?: O | null, callback?: JSCallback<BaseServer<S, L, O>> | null): void | Promise<BaseServer<S, L, O>>
  listen (listener: L, optsOrCallback?: O | JSCallback<BaseServer<S, L, O>> | null, callback?: Optional<JSCallback<BaseServer<S, L, O>>>): Promise<BaseServer<S, L, O>> | void {
    if (typeof optsOrCallback === 'function') {
      callback = optsOrCallback
      optsOrCallback = {} as O
    } else if (optsOrCallback == null) {
      optsOrCallback = {} as O
    }

    return this.serve(listener, this.parseOptions(optsOrCallback), callback ?? null)
  }

  close (): Promise<void>
  close (callback: JSErrorCallback): void
  /**
   * Stops the server from accepting new connections and keeps existing connections.
   * This function is asynchronous, the server is finally closed when all connections are ended and the server
   * emits a 'close' event.
   *
   * An `HTTPServer` waits at most `closeTimeout` milliseconds (default 2000) for active responses to finish
   * and then forces the remaining connections closed.
   *
   * The optional callback will be called once the 'close' event occurs. Unlike that event, it will be called
   * with an Error as its only argument if the server was not open when it was closed.
   * */
  close (callback?: JSErrorCallback): void | Promise<void> {
    const self = this
    return promiseOrCallback((cb) => {
      if (this.server == null) return cb(new Error('Server is not running'))
      return self._close(err => {
        cb(err ?? null)
        // Finally closed, set the state to closed
        self.readyState = STATES.closed
      })
    }, callback as JSCallback<void>, this)
  }

  /**
   * @internal
   *
   * These will always be overwritten, they define the way we serve the request
   * */

  protected parseOptions (opts: O): O {
    return opts
  }

  /***/
  protected serve (listener: L, opts: O, callback: JSCallback<BaseServer<S, L, O>> | null): Promise<BaseServer<S, L, O>> | void {
    if (this.readyState === BaseServer.STATES.connected || this.readyState === BaseServer.STATES.connecting) {
      // TODO: May look into doing the opposite here for the future and having multiple listeners that get spread out
      throw new Error('Cannot set multiple listeners for the same server')
    }

    this.readyState = STATES.connecting

    const self: BaseServer<S, L, O> = this
    const serve = new Promise<BaseServer<S, L, O>>((resolve, reject) => {
      this.server = this.factory(listener)
      this.handleConnections()

      const onListenError = (err: Error) => {
        self.readyState = STATES.disconnected
        this.onError(err, internalServerSlots.get(this)!.opts.shouldEmitConnectionError)
        return reject(err)
      }

      this.server.once('listening', () => {
        self.onListening(onListenError)
        return resolve(self)
      })

      this.server.once('error', onListenError)

      this.server.listen(opts)
    })

    return promiseOrCallback(cb => {
      serve.then((res) => cb(null, res)).catch(cb)
    }, callback, this)
  }

  // This should be overwritten to change for each submodule to work w/
  protected factory (...args: unknown[]): S {
    throw Object.assign(new Error('Not implemented'), { name: this.constructor.name })
  }

  /**
   * Allow for more complex modules to be added, those that have custom listens, or don't expose the actual listener
   * */
  protected setRawServer (server: S, emitErrors?: boolean): this {
    if (this.server != null || this.readyState !== STATES.disconnected) {
      throw new Error('Cannot call `setHTTP()` on a server that is already running.')
    }

    // Should never happen but don't want to think about if it did
    if (server instanceof BaseServer) {
      throw new Error('Cannot create a circular server value')
    }

    this.server = server
    this.handleConnections()

    const onAttachedListenError = (err: Error) => {
      this.onError(err, emitErrors)
    }

    this.server.on('error', onAttachedListenError)

    if (server.listening) {
      warn('server:setRawServer', { }, 'The server was already listening when attached, so the wrapper treats it as connected at once. Sockets accepted before attaching are not tracked and may not close gracefully.')

      this.markAsListening()
      return this
    }

    this.server.once('listening', () => this.onListening(onAttachedListenError))

    return this
  }

  // This is where the sockets are handled so they will be ready for close time
  private handleConnections () {
    const self = this

    this.server?.on('connection', socket => {
      if (internalServerSlots.get(this)!.closeCalled) {
        socket.destroy(new Error('Server is being closed'))
      } else {
        if (!('id' in socket)) {
          Object.defineProperty(socket, 'id', { value: this.connectionCounter++ })
        }

        self.sockets.add(socket)
        socket.once('close', () => {
          self.sockets.delete(socket)
        })

        self.emit('connection', socket)
      }
    })
  }

  /**
   * @private listeners
   * */

  private onListening (onListenError: (err: Error) => void) {
    this.server?.removeListener('error', onListenError)
    this.server?.on('error', (err) => this.emit('error', err))

    this.markAsListening()
  }

  private markAsListening () {
    this.readyState = STATES.connected
    this.emit('listening')
  }

  // In the future maybe look at retrying, with a retry policy
  //
  // i.e: New ports, or waiting for an old one to close first
  private onError (error: Error, shouldEmit: boolean = false) {
    warn('sever:onError', error)

    if (shouldEmit) {
      this.emit('error', error)
    }
  }

  private onClose () {
    this.readyState = STATES.disconnected
    this.server = null
    this.emit('close')
  }

  /**
   * Closing
   * */

  private _close (callback: JSErrorCallback) {
    const _this = this
    internalServerSlots.get(this)!.closeCalled = true

    switch (this.readyState) {
      case STATES.disconnected:
      case STATES.closed:
        callback()
        break

      case STATES.connected:
        this.readyState = STATES.disconnecting
        this.doClose(function (err) {
          if (err != null) {
            return callback(err)
          }
          _this.onClose()
          callback()
        })

        break
      case STATES.connecting: {
        const onConnected = () => {
          _this.removeListener(STATES.disconnected, onDisconnected)
          _this._close(callback)
        }

        const onDisconnected = () => {
          _this.removeListener(STATES.connected, onConnected)
          _this._close(callback)
        }

        this.once(STATES.connected, onConnected)
        this.once(STATES.disconnected, onDisconnected)
        break
      }

      case STATES.disconnecting:
        this.once('close', function () {
          callback()
        })
        break
    }

    return this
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
  protected doClose (callback: JSErrorCallback, attempt: number = 0): void {
    const self = this
    const sockets = Array.from(this.sockets)

    const exit = () => {
      verbose('server:doClose', { attempt }, 'took %s %s to close gracefully', attempt, attempt > 1 || attempt == 0 ? 'attempts' : 'attempt')
      this.server?.close(callback)
    }

    const next = (i: number) => {
      const socket = sockets[i]
      if (!socket) { return this.sockets.size ? self.doClose(callback, ++attempt) : exit() }

      // Finally destroy the socket
      if (socket.readyState === 'readOnly' || attempt === 3) {
        socket.destroy()
        self.sockets.delete(socket)
        next(++i)
      } else {
        socket.end(() => {
          next(++i)
        })
      }
    }

    if (attempt > 1) {
      return setTimeout(() => next(0), 150 * attempt) as unknown as void
    }

    verbose('server:doClose', { sockets: this.sockets.size, attempt }, 'Attempting to close %s sockets', this.sockets.size)
    return queueMicrotask(() => next(0))
  }
}
