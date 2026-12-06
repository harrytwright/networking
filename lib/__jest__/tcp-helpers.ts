import * as net from "net";

interface Command {
  delay?: number,
  op: 'listen' | 'write'
  packet: Buffer
  onResponse?: (data: Buffer) => void
}

function listener (command: Command) {
  return function listener (socket: net.Socket): void {
    if (command.delay && command.op === 'write') {
      return setTimeout(() => {
        socket.writable && socket.write(command.packet)
      }, command.delay) as unknown as void
    }

    queueMicrotask(() => {
      socket.writable && command.op === 'write' && socket.write(command.packet)

      // Listen just for the packet, if we never get it we'll just time out via jest
      // please note this is very, very basic, with no concept of working w/ larger than
      // small strings
      command.op === 'listen' && socket.on('data', data => {
        const buffer = Buffer.isBuffer(data) ? data : Buffer.from(data)
        if (buffer.compare(command.packet) === 0) {
          command.onResponse && command.onResponse(buffer)
        }
      })
    })
  }
}

export function write (message: string, delay?: number) {
  return listener({ packet: Buffer.from(message), delay, op: 'write' })
}

export function waitFor(message: string, onResponse: (buffer: Buffer) => void) {
  return listener({ packet: Buffer.from(message), op: 'listen', onResponse })
}
