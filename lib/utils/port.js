function NBound (min, max) {
  this.min = min
  this.max = max
}

const GLOBAL_CONSTANTS = {
  PORT_RANGE: new NBound(30000, 39999)
}

/**
 * Normalize a port into a number, string, or false.
 *
 * @param {string|number} val
 *
 * @returns {string|number|Boolean}
 */
function normalizePort (val) {
  const port = parseInt(val, 10)

  if (isNaN(port)) {
    // named pipe
    return val
  }

  if (port >= 0) {
    // port number
    return port
  }

  return false
}

/**
 * Get a random named between the two values supplied
 *
 * @param {number} min
 * @param {number} max
 *
 * @return {number}
 * */
function getRandomInt (min, max) {
  min = Math.ceil(min)
  max = Math.floor(max)
  return Math.floor(Math.random() * (max - min) + min) // The maximum is exclusive and the minimum is inclusive
}

/**
 * Get a random port between 30000 & 39999
 *
 * @return {number}
 * */
module.exports.random = () => getRandomInt(GLOBAL_CONSTANTS.PORT_RANGE.min, GLOBAL_CONSTANTS.PORT_RANGE.max)

/**
 * Normalize a port into a number, string, or false.
 *
 * @param {string|number} val
 *
 * @returns {string|number|Boolean}
 */
module.exports.normalise = normalizePort
