import { Networking } from './networking'
import { TCPServer, HTTPServer, States } from './server'

export = Object.assign(new Networking(), {
  TCPServer, HTTPServer, Networking, States
})
