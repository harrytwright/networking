type SignalID = string | symbol

/**
 * Very, very basic event emitter
 *
 * @see This is for https://github.com/nodejs/node-v0.x-archive/issues/7872
 * */
export class SignalEE {
  private readonly called: Set<Function> = new Set()

  constructor (private readonly listenersMap: Map<SignalID, Function[]> = new Map([])) {}

  /**
   * On the signal call the function
   *
   * @param {SignalID} signal - Signal to listen for
   * @param {Function} fn - Function to be called
   *
   * @return {SignalEE}
   * */
  once (signal: SignalID, fn: Function): SignalEE {
    let listeners: Function[] = []

    if (this.listenersMap.has(signal)) { listeners = this.listenersMap.get(signal)! }

    listeners.push(fn)
    this.listenersMap.set(signal, listeners)

    return this
  }

  emit (signal: SignalID, ...args: any[]): boolean {
    if (!this.listenersCount(signal)) { return false }

    const listeners = this.listeners(signal)
    for (let i = 0; i < listeners.length; i++) {
      if (this.called.has(listeners[i])) {
        continue
      }

      listeners[i](...args)
      this.called.add(listeners[i])
    }

    return true
  }

  removeAllListeners (signal: SignalID): SignalEE {
    this.listenersMap.delete(signal)
    return this
  }

  listenersCount (signal: SignalID): number {
    return this.listeners(signal).length
  }

  listeners (signal: SignalID): Function[] {
    return this.listenersMap.get(signal) ?? []
  }
}
