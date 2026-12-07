import net, { AddressInfo } from "net";
import { EventEmitter } from "events";

import { STATES } from "../enums/states";
import { JSCallback, JSErrorCallback } from "../../types/callback";
import { Optional } from "../../types/optional";

export interface IServer<
  S extends net.Server,
  L extends Function,
  O extends object
> extends EventEmitter {

  id: number

  readyState: STATES

  get port (): number | null

  get raw (): S | null

  address(): net.AddressInfo | string | null

  getConnections (): Promise<number>
  getConnections (callback: JSCallback<number>): void
  /**
   * Asynchronously get the number of concurrent connections on the server. Works when sockets were sent to forks.
   * */
  getConnections (callback?: JSCallback<number>): void | Promise<number>

  listen (listener: L): Promise<IServer<S, L, O>>
  listen (listener: L, opts: O): Promise<IServer<S, L, O>>
  listen (listener: L, callback: JSCallback<IServer<S, L, O>>): void
  listen (listener: L, opts: O, callback: JSCallback<IServer<S, L, O>>): void
  listen (listener: L, opts?: O | null, callback?: JSCallback<IServer<S, L, O>> | null): void | Promise<IServer<S, L, O>>
  listen (listener: L, optsOrCallback?: O | JSCallback<IServer<S, L, O>> | null, callback?: Optional<JSCallback<IServer<S, L, O>>>): Promise<IServer<S, L, O>> | void

  close (): Promise<void>
  close (callback: JSErrorCallback): void
  /**
   * Stops the server from accepting new connections and keeps existing connections.
   * This function is asynchronous, the server is finally closed when all connections are ended and the server
   * emits a 'close' event.
   *
   * The server waits at most `closeTimeout` milliseconds (default 2000) for open connections to finish
   * and then forces the remaining connections closed.
   *
   * The optional callback will be called once the 'close' event occurs. Unlike that event, it will be called
   * with an Error as its only argument if the server was not open when it was closed.
   * */
  close (callback?: JSErrorCallback): void | Promise<void>

  /**
   * Milliseconds close() waits for open connections before forcing them closed.
   * */
  closeTimeout: number
}
