import * as http from 'http'
import type { ListenOptions, Socket } from 'net'

import { verbose } from '../utils/logger'
import { BaseServer } from './base-server'
import { JSErrorCallback } from '../types/callback'

import { createPort } from '../utils/create-port'

const DEFAULT_CLOSE_TIMEOUT_MS = 2000

export class HTTPServer extends BaseServer<
http.Server,
http.RequestListener,
ListenOptions
> {
  /**
   * On close(), idle connections close at once and active responses may finish.
   * Connections still open after closeTimeout milliseconds are forced closed.
   * Infinity waits for every response to finish. Keep this below
   * Networking#shutdownTimeout (default 3000) so shutdown can force stuck
   * responses closed before its own deadline.
   */
  public closeTimeout: number = DEFAULT_CLOSE_TIMEOUT_MS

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

    const onRequest: http.RequestListener = (req, res) => closeConnectionAfterResponse(res)
    server.prependListener('request', onRequest)

    let closeTimer: ReturnType<typeof setTimeout> | undefined
    if (Number.isFinite(this.closeTimeout)) {
      closeTimer = setTimeout(() => server.closeAllConnections(), this.closeTimeout)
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
