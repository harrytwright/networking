import * as logger from './utils/logger'
import { SignalEE } from './utils/emitter'

interface SignalWatcherOptions {

  signals?: string[]

  listener: (signal: string) => void

}

interface Emitter {
  once: (signal: string | symbol, fn: Function) => Emitter // Once as really when we get a signal it's game over|
  emit: (signal: string | symbol, ...args: any[]) => boolean
  removeAllListeners: (signal: string | symbol) => Emitter
}

const DEFAULT_SIGNALS = ['SIGINT', 'SIGQUIT', 'SIGUSR2', 'SIGTERM']

export class SignalWatcher {
  private readonly signals: string[]

  private readonly listener: (signal: string) => void

  private readonly processHandlers: Map<() => void, string> = new Map()

  private listening: boolean = false

  get isListening (): boolean {
    return this.listening
  }

  constructor (
    options: SignalWatcherOptions,
    private readonly emitter: Emitter = new SignalEE()
  ) {
    this.signals = options.signals ?? DEFAULT_SIGNALS
    this.listener = function (signal) {
      logger.warn('signal-watcher:listen', { signal }, 'signal received: %s', signal)
      options.listener(signal)
    }
  }

  listen (): SignalWatcher {
    if (this.listening) { return this }

    this.signals.forEach(function (this: SignalWatcher, signal: string) {
      this.emitter.once(signal, this.listener)

      const self = this
      const handler = () => {
        self.emitter.emit(signal, signal)
      }
      this.processHandlers.set(handler, signal)
      process.once(signal, handler)
    }, this)

    this.listening = true
    return this
  }

  stop (): boolean {
    if (!this.listening) { return false }

    this.processHandlers.forEach((signal, handler) => {
      process.removeListener(signal, handler)
    })
    this.processHandlers.clear()

    this.signals.forEach(function (this: SignalWatcher, signal: string) {
      this.emitter.removeAllListeners(signal)
    }, this)

    this.listening = false
    return true
  }
}
