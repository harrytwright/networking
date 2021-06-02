const semver = require('semver')
const supported = require('../../package.json').engines.node

/**
 * @typedef {Object} UnsupportedVersion
 *
 * @property {string} version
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
    unsupported: !semver.satisfies(versionNoPrerelease, supported)
  }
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
