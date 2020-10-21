/**
 * Logging for when logger is not initialised yet
 * */

const log = (level) => (...args) => process.emit('log', level, ...args)
const logger = module.exports = {}
for (const level of ['silly', 'verbose', 'warn', 'notice', 'error', 'http']) {
  logger[level] = log(level)
}
