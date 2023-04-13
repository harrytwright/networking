import * as net from 'net'

import {BaseServer} from "./base-server";
import {createPort} from "../utils/create-port";

type NetListener = ((socket: net.Socket) => void)

/**
 * This is technically an abstract class, allowing for HTTP/HTTPS/HTTP2/TCP servers to be created
 * */
export class TCPServer extends BaseServer<net.Server, NetListener, net.ListenOptions> {

  // This will be a pipe if a pipe is set
  //
  // TODO: Adjust this, might be a better way to do it
  public pipe (withPrefix: boolean = false): string | null {
    if (typeof this.server?.address() !== 'string')
      return null
    return (this.server.address() as string).replace(withPrefix ? '' : require('xpipe').prefix, '')
  }

  protected parseOptions(opts: net.ListenOptions): net.ListenOptions {
    if (!opts.port && !opts.path) {
      opts.port = createPort()
    }

    if (opts.path) {
      opts.path = require('xpipe').eq(opts.path)
    }

    return opts
  }

  protected factory(listener: NetListener, ...args: unknown[]): net.Server {
    return net.createServer(listener)
  }

}
