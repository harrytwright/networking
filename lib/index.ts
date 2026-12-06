import { Networking } from './networking'
import { Closure } from './utils/closure'
import { TCPServer, States, HTTPServer } from './server'

export { Networking, TCPServer, HTTPServer, States, Closure }

const networking = Object.assign(new Networking(), {
  TCPServer, HTTPServer, Networking, States, Closure
})

Object.defineProperty(networking, 'default', { value: networking })

module.exports = networking
