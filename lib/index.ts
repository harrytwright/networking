import { Networking } from './networking'
import { Closure } from './utils/closure'
import { TCPServer, States, HTTPServer } from './server'
import { SignalWatcher } from './signal-watcher'

export { Networking, TCPServer, HTTPServer, States, Closure, SignalWatcher }

const networking = Object.assign(new Networking(), {
  TCPServer, HTTPServer, Networking, States, Closure, SignalWatcher
})

Object.defineProperty(networking, 'default', { value: networking })

module.exports = networking
