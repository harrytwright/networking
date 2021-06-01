const semver = require('semver')
const supported = require('../../package.json').engines.node
const CLSVersion = '<12.17.0'

/**
 * @typedef {Object} UnsupportedVersion
 *
 * @property {string} version
 * @property {Boolean} broken
 * @property {Boolean} unsupported
 * */

/**
 * Check supplied version satisfies the request version
 *
 * @param {string} version
 * @returns {UnsupportedVersion}
 * */
const checkVersion = exports.checkVersion = version => {
  const versionNoPrerelease = version.replace(/-.*$/, '')
  return {
    version: versionNoPrerelease,
    broken: semver.satisfies(versionNoPrerelease, CLSVersion),
    unsupported: !semver.satisfies(versionNoPrerelease, supported)
  }
}

let _checkForCLSTracerEmitted = false

/**
 * Check which middleware we used for tracer based on node version
 *
 * @return {Boolean}
 * */
exports.checkForCLSTracer = () => {
  const nodejs = checkVersion(process.version)
  if (nodejs.broken) {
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

/**
 * Check if this node version is supported with tests
 *
 * @return {Boolean}
 * */
exports.checkForUnsupportedNode = () => {
  const nodejs = checkVersion(process.version)
  return nodejs.unsupported
}
