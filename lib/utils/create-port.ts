interface Bounds {
  min: number
  max: number
}

export const DEFAULT_PORT_RANGE: Bounds = {
  min: 30000,
  max: 39999
}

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
  return Math.floor(Math.random() * (max - min) + min) // The maximum is exclusive and the minimum is inclusive
}

/**
 * Normalise a given port or return a random port between 30000 & 39999
 * */
export function createPort (): number
export function createPort (val: string | number): string | number
export function createPort (val?: string | number): string | number {
  // If we don't get a value, or invalid value is passed, we should return a random value
  if (!val || !['string', 'number'].includes(typeof val)) { return getRandomInt(DEFAULT_PORT_RANGE.min, DEFAULT_PORT_RANGE.max) }

  return normalise(val) || getRandomInt(DEFAULT_PORT_RANGE.min, DEFAULT_PORT_RANGE.max)
}
