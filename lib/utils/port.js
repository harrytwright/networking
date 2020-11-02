function NBound(min, max) {
  this.min = min
  this.max = max
}

const GLOBAL_CONSTANTS = {
  PORT_RANGE: new NBound(30000, 39999)
}

/**
 * Normalize a port into a number, string, or false.
 */
function normalizePort(val) {
  const port = parseInt(val, 10);

  if (isNaN(port)) {
    // named pipe
    return val;
  }

  if (port >= 0) {
    // port number
    return port;
  }

  return false;
}

function getRandomInt (min, max) {
  min = Math.ceil(min)
  max = Math.floor(max)
  return Math.floor(Math.random() * (max - min) + min) // The maximum is exclusive and the minimum is inclusive
}

/**
 * @param {number|string|undefined} port
 * */
module.exports.random = () => getRandomInt(GLOBAL_CONSTANTS.PORT_RANGE.min, GLOBAL_CONSTANTS.PORT_RANGE.max)
module.exports.normalise = normalizePort
