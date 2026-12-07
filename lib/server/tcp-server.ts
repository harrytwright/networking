import * as net from 'net'

import { BaseServer } from './base-server'
import { createDefaultPort } from '../utils/create-port'

/** Handle a TCP connection accepted by the underlying server. */
export type NetListener = ((socket: net.Socket) => void)

/**
 * This is technically an abstract class, allowing for HTTP/HTTPS/HTTP2/TCP servers to be created
 *
 * Warning: Due to lack of an easy way to close open sockets via `net` vs `http` - any sockets created prior to our
 * handling of the socket lifecycle are not guaranteed to be closed.
 * */
export class TCPServer extends BaseServer<net.Server, NetListener, net.ListenOptions> {
  // This will be a pipe if a pipe is set
  //
  // TODO: Adjust this, might be a better way to do it
  /** Return the pipe address, optionally retaining the xpipe prefix, or null for a numeric address. */
  public pipe (withPrefix: boolean = false): string | null {
    if (typeof this.server?.address() !== 'string') { return null }
    return (this.server.address() as string).replace(withPrefix ? '' : require('xpipe').prefix, '')
  }

  /** Attach a TCP server directly or through its server property. Track connections accepted after attachment. */
  public setServer (server: net.Server | { server: net.Server }, emitErrors: boolean = true): TCPServer {
    if (typeof server === 'object' && 'server' in server) {
      server = server.server
    }

    if (!(server instanceof net.Server)) {
      throw Object.assign(new Error('Must call `setServer` with a valid `net.Server`'), { server: Object.getPrototypeOf(server) })
    }

    return this.setRawServer(server, emitErrors)
  }

  /** Choose a default port when needed and resolve pipe paths through xpipe. */
  protected parseOptions (opts: net.ListenOptions): net.ListenOptions {
    if (opts.port == null && !opts.path) {
      opts.port = createDefaultPort()
    }

    if (opts.path) {
      opts.path = require('xpipe').eq(opts.path)
    }

    return opts
  }

  /** Create a Node.js TCP server with the supplied connection listener. */
  protected factory (listener: NetListener, ...args: unknown[]): net.Server {
    return net.createServer(listener)
  }
}
