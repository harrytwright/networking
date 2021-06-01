const { Networking } = require('./networking')

const Server = require('./server')

/**
 * Networking object, to create more of us
 *
 * @type {Networking}
 * */
Networking.prototype.Networking = Networking

/**
 * Server object, passing us down again.
 *
 * @type {Server}
 * */
Networking.prototype.Server = Server

module.exports = new Networking()

