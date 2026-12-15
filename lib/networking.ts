import net from 'net'
import http from 'http'

import { SignalWatcher } from './signal-watcher'
import { BaseServer, HTTPServer, TCPServer, NetListener } from './server'
import { markAsDefaultServer } from './server/base-server'
import { JSCallback, JSErrorCallback } from './types/callback'
import { Optional, UndefOptional } from './types/optional'
import { error, notice, verbose, warn } from './utils/logger'
import { Closure, ClosureFunction } from './utils/closure'
import { promiseOrCallback } from './utils/promise-or-callback'

/** @internal */
export type Server = BaseServer

/** @internal */
export type ServerCallback = JSCallback<TCPServer> | JSCallback<HTTPServer>

/** @internal */
export type ServerType = 'http' | 'net'

/** Configure shutdown signals and the shutdown deadline. */
export interface NetworkingOpts {
  /** Process signals that trigger shutdown. */
  signals: string[]
  /** Shutdown deadline in milliseconds before pending work triggers a forced exit. */
  shutdownTimeout: number
}

const DEFAULT_NETWORKING_OPTS: NetworkingOpts = {
  signals: ['SIGINT', 'SIGQUIT', 'SIGUSR2', 'SIGTERM'],
  shutdownTimeout: 3000
}

const SHUTDOWN_GRACE_PERIOD_MS = 1000

// We can keep this global as well, once we shut down we have gone
let isShuttingDown = false

let hasWarnedAboutUnwatchedSignals = false

/** Manage HTTP and TCP servers and run closures during process shutdown. */
export class Networking {
  /** Shutdown deadline in milliseconds, extended for pending closures with longer timeouts. */
  public shutdownTimeout: number

  private readonly servers: Server[]

  private readonly closures: Map<ClosureFunction, Closure>

  private readonly signalWatcher: SignalWatcher

  /** Return the first server, created as an HTTP server by the constructor. */
  get server (): HTTPServer {
    // The initial server will always be an HTTP server
    return this.servers[0]! as HTTPServer
  }

  /**
   * The shutdown deadline allowing pending closures time to finish.
   * Prevents early closure when waiting
   * */
  get estimatedTimeout (): number {
    let longestPendingClosureTimeout = 0

    for (const closure of this.closures.values()) {
      if (!closure.hasRan() && closure.timeout() > 0) {
        longestPendingClosureTimeout = Math.max(longestPendingClosureTimeout, closure.timeout())
      }
    }

    return longestPendingClosureTimeout > 0
      ? Math.max(this.shutdownTimeout, longestPendingClosureTimeout + SHUTDOWN_GRACE_PERIOD_MS)
      : this.shutdownTimeout
  }

  /** Whether shutdown signals are currently being watched. */
  get isWatchingSignals (): boolean {
    return this.signalWatcher.isListening
  }

  /** Whether the process is currently shutting down. */
  get isShuttingDown (): boolean {
    return isShuttingDown
  }

  /** Create an HTTP server wrapper and configure signal handling without starting a listener. */
  constructor (opts: Partial<NetworkingOpts> = DEFAULT_NETWORKING_OPTS) {
    const options = withDefaults(DEFAULT_NETWORKING_OPTS, opts)

    this.servers = []
    this.closures = new Map()

    this.signalWatcher = new SignalWatcher({
      signals: options.signals,
      listener: this.onSignal.bind(this)
    })

    this.shutdownTimeout = options.shutdownTimeout

    markAsDefaultServer(this.createServer())
  }

  /**
   * Register a shutdown closure with an optional timeout in milliseconds; zero disables its timer.
   * Registering the same function again replaces its earlier registration, including the timeout.
   * */
  closure (fn: ClosureFunction, timeout?: number): Networking {
    const closure = new Closure(fn)

    if (timeout !== undefined) {
      if (!Number.isFinite(timeout) || timeout < 0) {
        throw new TypeError('closure timeout must be a non-negative finite number')
      }

      closure.timeout(timeout)
    }

    this.closures.set(fn, closure)
    return this
  }

  /** Remove a closure by the function it was registered with. Does nothing if that function is not registered. */
  removeClosure (fn: ClosureFunction): Networking {
    if (this.isShuttingDown) {
      notice('networking:closure', 'unable to remove closure during shutdown')
      return this
    }

    if (!this.closures.has(fn))
      return this

    this.closures.delete(fn)

    return this
  }

  /** Watch shutdown signals so they trigger shutdown. */
  watchSignals (): Networking {
    this.signalWatcher.listen()
    return this
  }

  /** Create a server wrapper, or start listening when you pass a listener. */
  public createServer (): HTTPServer
  public createServer (type: 'net'): TCPServer
  public createServer (type: 'http'): HTTPServer
  public createServer (listener: NetListener): Promise<TCPServer>
  public createServer (listener: http.RequestListener): Promise<HTTPServer>
  public createServer (listener: NetListener, type: 'net'): Promise<TCPServer>
  public createServer (listener: http.RequestListener, type: 'http'): Promise<HTTPServer>
  public createServer (listener: NetListener, opts: net.ListenOptions): Promise<TCPServer>
  public createServer (listener: http.RequestListener, opts: net.ListenOptions): Promise<HTTPServer>
  public createServer (listener: NetListener, callback: JSCallback<TCPServer>): void
  public createServer (listener: http.RequestListener, callback: JSCallback<HTTPServer>): void
  public createServer (listener: NetListener, callback: JSCallback<TCPServer>, type: 'net'): void
  public createServer (listener: http.RequestListener, callback: JSCallback<HTTPServer>, type: 'http'): void
  public createServer (listener: NetListener, opts: net.ListenOptions, callback: JSCallback<TCPServer>): void
  public createServer (listener: http.RequestListener, opts: net.ListenOptions, callback: JSCallback<HTTPServer>): void
  public createServer (listener: NetListener, opts: net.ListenOptions, callback: JSCallback<TCPServer>, type: 'net'): void
  public createServer (listener: http.RequestListener, opts: net.ListenOptions, callback: JSCallback<HTTPServer>, type: 'http'): void
  public createServer (
    listener?: http.RequestListener | NetListener | ServerType,
    optsOrCallback?: net.ListenOptions | ServerCallback | ServerType,
    callback?: ServerCallback | ServerType,
    type: ServerType = 'http'
  ): Server | Promise<Server> | void {
    const [
      l, o, c, t, e
    ] = parseArgs(...arguments)

    const returnsWithoutListening = arguments.length === 0 || typeof listener === 'string' || listener == null

    if (!returnsWithoutListening && e != null) {
      throw e
    }

    const constructor = t === 'net' ? TCPServer : HTTPServer
    const server = new constructor()
    server.on('listening', () => { setImmediate(() => { this.warnIfSignalsAreNotWatched() }) })
    this.servers.push(server)

    if (returnsWithoutListening) {
      return server
    }

    // Ignore this for now, as the above will direct the code but doesn't pass IntelliJSense
    // @ts-expect-error
    return server.listen(l, o, c)
  }

  /** Start the first HTTP server and watch shutdown signals. Use a callback or the returned promise. */
  public listen (listener: http.RequestListener): Promise<HTTPServer>
  public listen (listener: http.RequestListener, opts: net.ListenOptions): Promise<HTTPServer>
  public listen (listener: http.RequestListener, callback: JSCallback<HTTPServer>): void
  public listen (listener: http.RequestListener, opts: net.ListenOptions, callback: JSCallback<HTTPServer>): void
  public listen (
    listener: http.RequestListener,
    optsOrCallback?: net.ListenOptions | JSCallback<HTTPServer>,
    callback?: Optional<JSCallback<HTTPServer>>): void | Promise<HTTPServer> {
    const server = this.server

    // May as well use the arguments function here to guarantee it's the correct values.
    // We can ignore type as if it's not correct the error will be thrown regardless
    const [
      l, o, c,, e
    ] = parseArgs(...arguments, 'http')

    if (e != null) {
      throw e
    }

    this.watchSignals()

    // @ts-expect-error
    return (server).listen(l as http.RequestListener, o, c)
  }

  private warnIfSignalsAreNotWatched () {
    const isDevelopment = process.env.NODE_ENV !== 'production' && process.env.NODE_ENV !== 'test'
    if (hasWarnedAboutUnwatchedSignals || !isDevelopment || this.isWatchingSignals) return

    hasWarnedAboutUnwatchedSignals = true
    process.emitWarning(
      'A server is listening but shutdown signals are not being watched, so they will not trigger shutdown. Call networking.watchSignals() to watch them.',
      { code: 'NETWORKING_SIGNALS_NOT_WATCHED' }
    )
  }

  private onSignal (signal: string) {
    warn('networking:onSignal', { signal }, 'Handling %s', signal)
    this.shutdown(signal)
  }

  /**
   * This is when you wish to close the servers but don't need to call any closures
   * */
  close (): Promise<void>
  close (callback: JSErrorCallback): void
  close (callback?: JSErrorCallback): Promise<void> | void {
    const close = async (server: Server) => {
      if (server.raw == null) return
      return await server.close()
    }

    return promiseOrCallback((cb) => {
      Promise.allSettled(this.servers.map(close)).then((results) => {
        const errors = results.flatMap(r => r.status === 'rejected' ? [r.reason] : [])
        if (errors.length > 0)
          throw new AggregateError(errors, 'One or more servers failed to close')
        cb(null)
      }).catch((err) => cb(err))
    }, callback as JSCallback<void>)
  }

  /**
   * This is a complete shutdown
   * */
  shutdown (): never
  shutdown (reason: string): never
  shutdown (reason?: string): never {
    // This is for testing, should only be used in testing
    const dryRun = (arguments.length === 2 && typeof arguments[1] === 'function') && arguments[1] as Function
    ;(dryRun && process.env.NODE_ENV === 'production') &&
      warn('networking:shutdown', 'dry run was passed but in a production env')

    if (!reason) {
      reason = 'manual'
    }

    // Log info out to the user
    warn('networking:shutdown', 'shutdown caused by: %s', reason)
    verbose('networking:shutdown', 'this will cause `process.exit` to be called')
    verbose('networking:shutdown', 'if you wish to close without exit, use `.close()`')

    // No point double shutting down
    if (isShuttingDown) {
      process.emitWarning('`networking.shutdown` called multiple times')
      return void 0 as never
    }

    let failed = false
    !dryRun && (isShuttingDown = true)

    this.signalWatcher.stop()

    notice('networking:shutdown', 'Shutting down :(')

    const closure = async () => {
      // Since closure gets called twice, only run those that haven't been run yet
      const closures = [...this.closures.values()].filter((closure) => !closure.hasRan())
      verbose('networking:shutdown:closure', { queue: closures.length }, 'calling shutdown queue: %d', closures.length)

      // Maybe all settled here, so we can log all the errors in aggregation
      return await Promise.allSettled(closures.map(async (closure) => await new Promise<void>((resolve, reject) => {
        closure.run((err) => {
          if (err != null) { return reject(err) }
          resolve()
        })
      })))
    }

    const timeout = this.estimatedTimeout
    const timer = setTimeout(() => {
      error('networking:shutdown:timeout', { timeout }, 'could not shutdown connections in time (%d)', timeout)

      // Run any aux shutdowns here
      closure().then((results) => {
        const errored = results.filter(result => result.status === 'rejected') as PromiseRejectedResult[]
        if (errored.length > 0) {
          errored.map((err) => {
            error('networking:shutdown:timeout', err.reason)
          })
        }
      }).finally(() => {
        process.nextTick(() => {
          dryRun ? dryRun(1) : process.exit(1)
        })
      })
    }, timeout)

    // Only close can throw - So moved here to keep below as `all` where the catch is handled
    // earlier and errors logged. Not often will this hit, but good to have here
    const handleClosing = this.close().catch((reason) => {
      error('networking:shutdown', 'Failure on closing %s', reason)
      failed = true

      const errors = reason instanceof AggregateError ? reason.errors : [reason]
      errors.forEach((err) => error('networking:shutdown', err))
    })

    // run them parallel
    // or we'll hit the timeout
    Promise.all([handleClosing, closure()]).then(([,results]) => {
      const errored = results.filter(result => result.status === 'rejected') as PromiseRejectedResult[]
      failed = failed || errored.length > 0
      errored.length > 0 && error('networking:shutdown', { closures: errored }, '%d closures failed', errored.length)
    }).then(() => {
      clearTimeout(timer)

      notice('networking:shutdown', 'i guess this is the end...')
      process.nextTick(() => {
        dryRun ? dryRun(failed ? 1 : 0) : process.exit(failed ? 1 : 0)
      })
    })

    return void 0 as never
  }
}

type ArgumentsReturn = [
  UndefOptional<http.RequestListener | NetListener>,
  UndefOptional<net.ListenOptions>,
  UndefOptional<JSCallback<HTTPServer> | JSCallback<TCPServer>>,
  ServerType,
  UndefOptional<Error>
]

/**
 * Parse the createServer args
 *
 * Note: exported for testing
 * @internal
 * */
export function parseArgs (
  listener?: http.RequestListener | NetListener | ServerType,
  optsOrCallback?: net.ListenOptions | JSCallback<HTTPServer> | JSCallback<TCPServer> | ServerType,
  callback?: JSCallback<HTTPServer> | JSCallback<TCPServer> | ServerType,
  type?: ServerType
): ArgumentsReturn {
  // Place these here mainly for typescript, but cleaner variables being set
  let error; let fn; let cb; let opts; let parsedType: UndefOptional<ServerType>

  // Check if this is the listener, or the type. Anything else is an error
  if (typeof listener === 'function') {
    fn = listener
    parsedType = listener.length <= 1 ? 'net' : 'http'
  } else if (typeof listener === 'string' && ['http', 'net'].includes(listener)) {
    type = listener
  } else if (arguments.length >= 1) { // parseArgs({}, () => {}), 0 args can be ignored as we set that to 'http'
    error = Object.assign(new TypeError('A listener function must be set'), { listener: typeof listener })
    return [undefined, undefined, undefined, 'http', error]
  }

  // Check if this is either the options, callback, or type
  if (typeof optsOrCallback === 'function') {
    cb = optsOrCallback
  } else if (typeof optsOrCallback === 'object') {
    opts = Object.assign({}, optsOrCallback)
  } else if (typeof optsOrCallback === 'string' && ['http', 'net'].includes(optsOrCallback)) {
    type = optsOrCallback
  }

  // Check to see if it's a callback or type
  if (typeof callback === 'function') {
    cb = callback
  } else if (typeof callback === 'string' && ['http', 'net'].includes(callback)) {
    type = callback
  }

  // Parsed type has to be type here as no other arguments are passed
  if (arguments.length === 1 && typeof listener === 'function' && parsedType != null) {
    type = parsedType
  }

  // If we have a parsed type, and a type value, and it's not the same as the value passed lets throw the error
  //
  // This will mainly be caused by either being unable to process the server type, so the function passed
  // is wrong in a way, maybe the user had the wrong arguments, or they just typed the wrong type
  if (parsedType != null && type != null && parsedType !== type) {
    error = Object.assign(new TypeError('Unable to process server type'), { type, parsedType })
  }

  // Set the type parsed type if we have it and type doesn't exist, or set it to the default 'http'
  if (type == null && parsedType != null) {
    type = parsedType
  } else if (type == null) {
    type = 'http'
  }

  return [fn, opts, cb, type, error]
}

type Defaulted<T, D> = Omit<T, keyof D> & {
  [K in keyof D & keyof T]-?: Exclude<T[K], undefined> | D[K];
};

function withDefaults<T extends object, D extends Partial<T>>(
  defaults: D,
  supplied: T
): Defaulted<T, D> {
  return {
    ...defaults,
    ...Object.fromEntries(
      Object.entries(supplied).filter(([, v]) => v !== undefined)
    ),
  } as Defaulted<T, D>;
}
