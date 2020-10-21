const Server = require('./lib/server')
const tracer = require('./lib/middleware/trace')

module.exports = new Server()

module.exports.middleware = Object.assign({}, {
  tracer
})
