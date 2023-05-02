import * as net from "net";

import { Networking } from './networking'
import { IServer } from './server'

export { Closure } from './utils/closure'
export { TCPServer, HTTPServer, States } from './server'
export type { ClosureFunction } from '../build/utils/closure'

export interface Server<
  S extends net.Server = net.Server,
  L extends Function = () => {},
  O extends object = {}
> extends IServer<S, L, O> {}

declare let networking: Networking

export default networking
