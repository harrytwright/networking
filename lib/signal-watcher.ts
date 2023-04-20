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
    this.signals.forEach(function (this: SignalWatcher, signal: string) {
      this.emitter.once(signal, this.listener)

      const self = this
      process.once(signal, () => {
        self.emitter.emit(signal, signal)
      })
    }, this)

    this.listening = true
    return this
  }

  stop (): boolean {
    if (!this.listening) { return false }

    this.signals.forEach(function (this: SignalWatcher, signal: string) {
      this.emitter.removeAllListeners(signal)
    }, this)

    this.listening = false
    return true
  }
}
