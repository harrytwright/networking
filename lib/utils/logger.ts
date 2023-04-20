import { LogLevels } from '@harrytwright/logger'

const logger = (level: LogLevels) => {
  function log (namespace: string, err: Error): void
  function log (namespace: string, ctx: object, format: string, ...args: any[]): void
  function log (namespace: string, format: string, ...args: string[]): void
  function log (namespace: string, ...args: any[]): void {
    // @ts-expect-error
    process.emit('log', level, namespace, ...args) // This is handled by a log listener
  }

  return log
}

export const silly = logger('silly')

export const verbose = logger('verbose')

export const info = logger('info')

export const timing = logger('timing')

export const http = logger('http')

export const notice = logger('notice')

export const warn = logger('warn')

export const error = logger('error')

export const silent = logger('silent')
