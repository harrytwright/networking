const semver = require('semver')
const logger = require('./proc-log')
const supported = require('../../package.json').engines.node
const CLSVersion = '<12.17.0'

const checkVersion = exports.checkVersion = version => {
  const versionNoPrerelease = version.replace(/-.*$/, '')
  return {
    version: versionNoPrerelease,
    broken: semver.satisfies(versionNoPrerelease, CLSVersion),
    unsupported: !semver.satisfies(versionNoPrerelease, supported)
  }
}

let _checkForCLSTracerEmitted = false
exports.checkForCLSTracer = () => {
  const nodejs = checkVersion(process.version)
  if (nodejs.broken) {
    logger.warn('unsupported', { ...nodejs }, 'cls-rtracer^1.4.1 will be removed in the next major node-version')

    /**
     * Emit this since for some reason the logger is not passing to the log stream??
     * */
    if (!_checkForCLSTracerEmitted) {
      process.emitWarning('deprecation', {
        detail: 'cls-rtracer^1.4.1 will be removed in the next major node-version'
      })
      _checkForCLSTracerEmitted = true
    }
  }
  return nodejs.broken
}

exports.checkForUnsupportedNode = () => {
  const nodejs = checkVersion(process.version)
  return nodejs.unsupported
}
