import * as http from 'http'
import type { ListenOptions, Socket } from 'net'

import { verbose } from '../utils/logger'
import { BaseServer } from './base-server'
import { JSErrorCallback } from '../types/callback'

import { createDefaultPort } from '../utils/create-port'

/** Wrap an HTTP server and allow active responses to finish during shutdown. */
export class HTTPServer extends BaseServer<
http.Server,
http.RequestListener,
ListenOptions
> {
  /** Choose a default port when neither a port nor a path is set. */
  protected parseOptions (opts: ListenOptions): ListenOptions {
    if (opts.port == null && !opts.path) {
      opts.port = createDefaultPort()
    }

    return opts
  }

  /** Attach an HTTP server directly or through its server property. Track connections accepted after attachment. */
  public setHTTP (server: http.Server | { server: http.Server }, emitErrors: boolean = true): HTTPServer {
    if (typeof server === 'object' && 'server' in server) {
      server = server.server
    }

    if (!(server instanceof http.Server)) {
      throw Object.assign(new Error('Must call `setServer` with a valid `http.Server`'), { server: Object.getPrototypeOf(server) })
    }

    return this.setRawServer(server, emitErrors)
  }

  /** Create a Node.js HTTP server with the supplied request listener. */
  protected factory (listener: http.RequestListener, ...args: any[]): http.Server {
    return http.createServer(listener)
  }

  /** Close idle connections, let active responses finish and force closure after the close timeout. */
  protected doClose (callback: JSErrorCallback): void {
    const server = this.server!
    const closeConnectionAfterResponse = (res: http.ServerResponse) => {
      if (!res.headersSent) {
        res.setHeader('connection', 'close')
      }
      res.once('close', () => server.closeIdleConnections())
    }

    for (const socket of this.sockets) {
      const res = (socket as Socket & { _httpMessage?: http.ServerResponse })._httpMessage
      if (res != null) closeConnectionAfterResponse(res)
    }

    const onRequest: http.RequestListener = (_, res) => closeConnectionAfterResponse(res)
    server.prependListener('request', onRequest)

    let closeTimer: NodeJS.Timeout | undefined
    if (Number.isFinite(this.closeTimeout)) {
      closeTimer = setTimeout(() => {
        this.sockets.forEach(socket => socket.destroy())
        server.closeAllConnections()
      }, this.closeTimeout)
      closeTimer.unref()
    }

    verbose('http-server:doClose', { sockets: this.sockets.size }, 'Attempting to close %s sockets', this.sockets.size)
    server.close(err => {
      clearTimeout(closeTimer)

      server.removeListener('request', onRequest)
      callback(err)
    })
  }
}
