interface Bounds {
  min: number
  max: number
}

export const DEFAULT_PORT_RANGE: Bounds = {
  min: 30000,
  max: 39999
}

let hasWarnedAboutRandomDefaultPort = false

function normalise (val: string | number): string | number | void {
  let port

  if (typeof val === 'string') {
    port = parseInt(val, 10)
  } else {
    port = val
  }

  if (isNaN(port)) {
    // named pipe
    return val
  }

  if (port >= 0) {
    // port number
    return port
  }
}

function getRandomInt (min: number, max: number): number {
  min = Math.ceil(min)
  max = Math.floor(max)
  return Math.floor(Math.random() * (max - min + 1) + min) // The maximum and minimum are inclusive
}

/**
 * Normalise a given port or return a random port between 30000 & 39999
 * */
export function createPort (): number
export function createPort (val: string | number): string | number
export function createPort (val?: string | number): string | number {
  // If we don't get a value, or invalid value is passed, we should return a random value
  if (val == null || !['string', 'number'].includes(typeof val)) { return getRandomInt(DEFAULT_PORT_RANGE.min, DEFAULT_PORT_RANGE.max) }

  const normalised = normalise(val)
  return normalised === 0 ? normalised : normalised || getRandomInt(DEFAULT_PORT_RANGE.min, DEFAULT_PORT_RANGE.max)
}

export function createDefaultPort (): number {
  if (!hasWarnedAboutRandomDefaultPort) {
    hasWarnedAboutRandomDefaultPort = true
    process.emitWarning(
      `Calling listen() without a port or path picks a random port between ${DEFAULT_PORT_RANGE.min} and ${DEFAULT_PORT_RANGE.max}. A future release will default to port 0 so the operating system assigns a free port. Pass { port: 0 } to listen() to opt in now.`,
      { type: 'DeprecationWarning', code: 'NETWORKING_DEP_RANDOM_DEFAULT_PORT' }
    )
  }

  return createPort()
}
