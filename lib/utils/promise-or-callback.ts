import { EventEmitter } from 'events'

import { Optional } from '../types/optional'
import { JSCallback } from '../types/callback'

const emittedSymbol = Symbol.for('networking:emitted')

export function promiseOrCallback<T = unknown> (fn: (fn: JSCallback<T>) => void): Promise<T>
export function promiseOrCallback<T = unknown> (fn: (fn: JSCallback<T>) => void, ee: EventEmitter): Promise<T>
export function promiseOrCallback<T = unknown> (fn: (fn: JSCallback<T>) => void, callback: JSCallback<T>): void
export function promiseOrCallback<T = unknown> (fn: (fn: JSCallback<T>) => void, callback: JSCallback<T>, ee: EventEmitter): void
export function promiseOrCallback<T = unknown> (fn: (fn: JSCallback<T>) => void, callback?: JSCallback<T> | null, ee?: EventEmitter): void | Promise<T> // Catch all overload
/**
 * Return both a promise and callback depending on if the callback value is set or not
 *
 * @param {Function|null} callbackOrEE
 * @param {Function} fn
 * @param {EventEmitter} [ee]
 *
 * @returns {Promise<any>}
 * */
export function promiseOrCallback<T = unknown> (
  fn: (fn: JSCallback<T>) => void,
  callbackOrEE?: JSCallback<T> | null | EventEmitter,
  ee?: EventEmitter
): void | Promise<T> {
  if (callbackOrEE != null && typeof callbackOrEE === 'object') {
    ee = callbackOrEE
  }

  if (typeof callbackOrEE === 'function') {
    return fn(function (this: unknown, error?: Optional<Error>): void {
      if (error != null) {
        // @ts-expect-error
        if (ee != null && ee.listeners('error').length > 0 && !error[emittedSymbol]) {
          // @ts-expect-error
          error[emittedSymbol] = true
          ee.emit('error', error)
        }

        try {
          callbackOrEE(error)
        } catch (error) {
          return process.nextTick(() => {
            throw error
          })
        }
        return
      }

      // @ts-expect-error
      // we can ignore this as we know it's the correct arguments
      callbackOrEE.apply(this, arguments)
    })
  }

  return new Promise<T>((resolve, reject) => {
    fn(function (error?: Optional<Error>, res?: Optional<T>) {
      if (error != null) {
        // @ts-expect-error
        if (ee != null && ee.listeners('error').length > 0 && !error[emittedSymbol]) {
          // @ts-expect-error
          error[emittedSymbol] = true
          ee.emit('error', error)
        }
        return reject(error)
      }

      if (arguments.length > 2) {
        return resolve(Array.prototype.slice.call(arguments, 1) as unknown as T)
      }

      resolve(res as T)
    })
  })
}
