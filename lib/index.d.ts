import type * as net from 'net'
import { Networking as NetworkingClass, NetworkingOpts as NetworkingOptions } from './networking'
import { TCPServer as TCPServerClass, HTTPServer as HTTPServerClass, States as StatesEnum, IServer } from './server'
import { Closure as ClosureClass, ClosureFunction as ClosureCallback } from './utils/closure'
import { SignalWatcher as SignalWatcherClass } from './signal-watcher'

declare const networking: NetworkingClass & {
  Networking: typeof NetworkingClass
  TCPServer: typeof TCPServerClass
  HTTPServer: typeof HTTPServerClass
  States: typeof StatesEnum
  Closure: typeof ClosureClass
  default: typeof networking
  SignalWatcher: typeof SignalWatcherClass
}

declare namespace networking {
  type Networking = NetworkingClass
  type TCPServer = TCPServerClass
  type HTTPServer = HTTPServerClass
  type States = StatesEnum
  type Closure = ClosureClass
  type NetworkingOpts = NetworkingOptions
  type ClosureFunction = ClosureCallback
  type SignalWatcher = SignalWatcherClass
  interface Server<
    S extends net.Server = net.Server,
    L extends Function = () => {},
    O extends object = {}
  > extends IServer<S, L, O> {}
}

export = networking
