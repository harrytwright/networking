const http = require('http')

const chai = require('chai')
chai.use(require('chai-match'))

const got = require('got')
const delay = require('delay')
const sinon = require('sinon')

const expect = chai.expect

const { Server } = require('../lib/server')

describe('server', function () {

  let emit = process.emitWarning

  before(function () {
    process.emitWarning = () => {}
  })

  after(function () {
    process.emitWarning = emit
  })

  // Listening
  describe('listen', function () {
    describe('valid arguments', function () {
      it('should create a valid http server', async function () {
        const server = new Server({})

        await server.listen((req, res) => {
          res.end('Hello There')
        }, 4000)

        expect(server.port).to.be.eq(4000)
        expect(server.readyState).to.be.eq(Server.STATES.connected)

        await server.close()
      })
    })

    describe('same port', function () {
      let _server = new Server({})

      before(function (done) {
        _server.listen((req, res) => { res.end('Hello There') }, 4000, done)
      })

      after(function (done) {
        _server.close(done)
      })

      it('should throw an error', async function () {
        const server = new Server({ })

        try {
          await server.listen((req, res) => { res.end('Hello There') }, 4000)
          expect.fail('Should throw an error')
        } catch (err) {
          expect(err.message).to.match(/^listen EADDRINUSE: address already in use :::4000*$/)
        } finally {
          await server.close()
        }
      })
    })

    describe('random port', function () {
      it('should generate one', async function () {
        const server = new Server({})

        await server.listen((req, res) => {
          res.end('Hello There')
        })

        expect(server.port).to.not.be.null
        expect(server.port).to.be.greaterThan(30000)
        expect(server.port).to.be.lessThan(39999)
        expect(server.readyState).to.be.eq(Server.STATES.connected)

        await server.close()
      })
    })

    describe('using callback', function () {
      describe('valid listen', function () {
        it('should create a valid http server', function (done) {
          const callback = (error, server) => {
            expect(error).to.be.null
            expect(server.port).to.not.be.null
            expect(server.port).to.be.greaterThan(30000)
            expect(server.port).to.be.lessThan(39999)
            expect(server.readyState).to.be.eq(Server.STATES.connected)

            server.close(done)
          }

          const server = new Server({})
          server.listen((req, res) => {
            res.end('Hello There')
          }, callback)
        })
      })

      describe('returning an error', function () {
        let _server = new Server({})

        before(function (done) {
          _server.listen((req, res) => { res.end('Hello There') }, 4000, done)
        })

        after(function (done) {
          _server.close(done)
        })

        it('should throw an error', function (done) {
          const callback = (error) => {
            expect(error).to.not.be.null
            expect(error.message).to.match(/^listen EADDRINUSE: address already in use :::4000*$/)
            done()
          }

          const server = new Server({})
          server.listen((req, res) => {
            res.end('Hello There')
          }, 4000, callback)
        })
      })
    })

    describe('events', function () {
      describe('failure', function () {
        let _server = new Server({})

        before(function (done) {
          _server.listen((req, res) => { res.end('Hello There') }, 4000, done)
        })

        after(function (done) {
          _server.close(done)
        })

        describe('callback', function () {
          it('should emit an error', function (done) {
            const callback = () => { }

            const server = new Server({})
            server.on('error', (error) => {
              expect(error).to.not.be.null
              expect(error.message).to.match(/^listen EADDRINUSE: address already in use :::4000*$/)
              done()
            })

            server.listen((req, res) => {
              res.end('Hello There')
            }, 4000, callback)
          })
        })

        describe('promise', function () {
          it('should emit an error', function (done) {
            const server = new Server({})
            server.on('error', (error) => {
              expect(error).to.not.be.null
              expect(error.message).to.match(/^listen EADDRINUSE: address already in use :::4000*$/)
              done()
            })

            const listener = (req, res) => {
              res.end('Hello There')
            }

            // The promise is resolved above
            server.listen(listener, 4000).then(() =>expect.fail('Should not pass')).catch(() => { })
          })
        })
      })
    })
  })

  // Closing
  describe('close', function () {
    describe('calling close on connecting', function () {
      it('should close', async function () {
        const listener = () => { }

        let server = new Server({ })
        server.listen(listener)

        expect(server.readyState).to.be.eq(Server.STATES.connecting)
        await server.close()
        expect(server.readyState).to.be.eq(Server.STATES.disconnected)
      })
    })

    describe('calling close when closing', function () {
      it('should close', async function () {
        const listener = () => { }

        let server = new Server({ })
        await server.listen(listener)

        server.close()
        expect(server.readyState).to.be.eq(Server.STATES.disconnecting)
        await server.close()
        expect(server.readyState).to.be.eq(Server.STATES.disconnected)
      })
    })

    describe('handling sockets', function () {
      describe('stop accepting new connections', function () {
        // Seemed to cause a crash if not set high
        this.timeout(5000)

        it('should close and throw ECONNREFUSED', async function () {
          // Seemed to cause a crash if not set high
          this.timeout(5000)

          const listener = (req, res) => {
            res.end('ok')
          }

          let server = new Server({ })
          await server.listen(listener)

          await delay(50)

          await server.close()

          await delay(50)

          try {
            await get({
              hostname: 'localhost',
              port: server.port
            })
            expect.fail('Should throw')
          } catch (err) {
            expect(err).to.not.be.null
            expect(err.message).to.match(/^connect ECONNREFUSED/)
          }
        })
      })

      describe('hanging socket', function () {
        it('should close', async function () {
          const spy = sinon.spy();

          const server = new Server({})
          await server.listen(() => spy())

          got('http://localhost:'+server.port)

          await delay(50)

          expect(spy.called).to.be.true

          server.close()

          await delay(100)

          expect(await server.getConnections()).to.be.eq(1)

          await delay(100)

          expect(await server.getConnections()).to.be.eq(0)
        })
      })
    })
  })

  // Creating from a server
  //
  // In the future any possible subset of net.Server will be allowed to run
  //
  // these will be specified in the `Server({...})` || `ADVTR_HTTPS=true node ./...`
  describe('setHTTP', function () {
    describe('valid http server', function () {
      it('should allow server to manage it', function (done) {
        const spy = sinon.spy();

        const httpServer = http.createServer((req, res) => {
          spy()
          res.end('Hello')
        });
        httpServer.listen(4000)

        const server = new Server({})
        server.on('open', async () => {
          await got('http://localhost:4000')
          expect(spy.called).to.be.true

          server.close(done)
        })

        // May look at having this as a promise/callback
        server.setHTTP(httpServer)
      })
    })

    describe('invalid http server object', function () {
      it('should throw an error', function () {
        const httpsServer = require('https').createServer(() => {})
        const server = new Server({})
        expect(() => server.setHTTP(httpsServer)).to.throw('Must call `setHTTP()` with a valid `http.Server`')
      })
    })

    describe('server already running', function () {
      it('should throw an error', async function () {
        const httpServer = http.createServer(() => {})
        const server = new Server({})
        await server.listen(() => {})

        expect(() => server.setHTTP(httpServer)).to.throw('Cannot call `setHTTP()` on a server that is already running.')

        await server.close()
      })
    })

    describe('http server not listening listening', function () {
      it('should throw an error', function () {
        const httpServer = http.createServer(() => {})
        const server = new Server({})

        expect(() => server.setHTTP(httpServer)).to.throw('Cannot call `setHTTP()` a `http.Server` that isn\'t running.')
      })
    })
  })

  describe('readyState', function () {
    describe('invalid readyState', function () {
      it('should throw an error', function () {
        let server = new Server({ })
        expect(() => server.readyState = 'unknown').to.throw('Invalid connection state: unknown')
      })
    })

    describe('passing same readyState', function () {
      let server = new Server({ })
      server.on(Server.STATES.disconnected, () => {
        expect.fail('Should not be called')
      })

      server.readyState = Server.STATES.disconnected
    })
  })

})

function get (options) {
  return new Promise((resolve, reject) => {
    const req =  http.get(options, resolve)

    req.on('error', (e) => {
      reject(e)
    });

    req.end()
  })
}
