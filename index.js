const Server = require('./lib/server')

const plugins = ['trace', 'morgan']
const middleware = {}
for (let i = 0; i < plugins.length; i++) {
  middleware[plugins[i]] = require(`./lib/middleware/${plugins[i]}`)
}

module.exports = new Server()

module.exports.STATES = Server.STATES

module.exports.middleware = Object.assign({}, middleware)
