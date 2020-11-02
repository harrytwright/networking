// const Server = require('./lib/server')
//
// const plugins = ['trace', 'morgan']
// const middleware = {}
// for (let i = 0; i < plugins.length; i++) {
//   middleware[plugins[i]] = require(`./lib/middleware/${plugins[i]}`)
// }
//
// module.exports = new Server()
//
// module.exports.STATES = Server.STATES
//
// module.exports.middleware = Object.assign({}, middleware)

// const Server = require()

process.on('log', function () {
  console.log(...arguments)
})
//
// const networking = require('./lib')
// networking.shutdown()
// // networking.listen((req, res) => {
// //   res.end(
// //     `<html>
// //       <body>
// //         <h1>Hello, World!</h1>
// //        </body>
// //      </html>`
// //   );
// // })

// const Closure = require('./lib/closure')
const networking = require('./lib')
networking.closure(function (done) {
  setTimeout(done, 30000)
})
networking.shutdown()

// const closer = new Closer(function (done) {
//   setTimeout(done, 30000)
// })
// closer.run((err) => {
//   console.log(err)
// })
