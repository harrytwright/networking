import * as http from 'http'
import type { ListenOptions, Socket } from 'net'

import { verbose } from '../utils/logger'
import { BaseServer } from './base-server'
import { JSErrorCallback } from '../types/callback'

import { createPort } from '../utils/create-port'

export class HTTPServer extends BaseServer<
http.Server,
http.RequestListener,
ListenOptions
> {
  protected parseOptions (opts: ListenOptions): ListenOptions {
    if (!opts.port && !opts.path) {
      opts.port = createPort()
    }

    return opts
  }

  public setHTTP (server: http.Server | { server: http.Server }, emitErrors: boolean = true): HTTPServer {
    if (typeof server === 'object' && 'server' in server) {
      server = server.server
    }

    if (!(server instanceof http.Server)) {
      throw Object.assign(new Error('Must call `setServer` with a valid `http.Server`'), { server: Object.getPrototypeOf(server) })
    }

    return this.setRawServer(server, emitErrors)
  }

  protected factory (listener: http.RequestListener, ...args: any[]): http.Server {
    return http.createServer(listener)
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
  protected doClose (callback: JSErrorCallback, attempt: number = 1): void {
    const self = this
    const sockets = Array.from(this.sockets)

    const exit = () => {
      verbose('http-server:doClose', { attempt }, 'took %s %s to close gracefully', attempt, attempt > 1 || attempt == 0 ? 'attempts' : 'attempt')
      this.server?.close(callback)

      // Force any connections created prior to our handling of the socket lifecycle to be closed.
      // According to the docs, placed here to avoid race conditions where new connections are created between a call
      // to this and a call to server.close
      this.server?.closeAllConnections()
    }

    const next = (i: number) => {
      const socket: (Socket & { _httpMessage?: http.ServerResponse }) | undefined = sockets[i]
      if (!socket) { return this.sockets.size ? self.doClose(callback, ++attempt) : exit() }

      const serverResponse = socket._httpMessage

      if ((serverResponse != null) && attempt !== 3) {
        if (!serverResponse.headersSent) {
          serverResponse.setHeader('connection', 'close')
        }
      } else {
        socket.destroy()
        self.sockets.delete(socket)
      }

      next(++i)
    }

    verbose('http-server:doClose', { sockets: this.sockets.size, attempt }, 'Attempting to close %s sockets', this.sockets.size)
    return queueMicrotask(() => next(0))
  }
}
