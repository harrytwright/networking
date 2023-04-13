import { satisfies } from 'semver'

const supported = require('../../package.json').engines.node

/**
 * @typedef {Object} CheckedVersion
 *
 * @property {string} version
 * @property {Boolean} unsupported
 * */
interface CheckedVersion {
  version: string
  unsupported: boolean
}

/**
 * Check supplied version satisfies the request version
 *
 * @param {string} version
 * @returns {CheckedVersion}
 * */
export function checkVersion (version: string): CheckedVersion {
  const versionNoPrerelease = version.replace(/-.*$/, '')
  return {
    version: versionNoPrerelease,
    unsupported: !satisfies(versionNoPrerelease, supported)
  }
}

/**
 * Check if this node version is supported with tests
 *
 * @return {Boolean}
 * */
export function checkForUnsupportedNode (): boolean  {
  const nodejs = checkVersion(process.version)
  return nodejs.unsupported
}
