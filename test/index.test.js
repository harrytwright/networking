const http = require('http')
const EventEmitter = require('events')

const chai = require('chai')
chai.use(require('chai-match'))

const got = require('got')
const delay = require('delay')
const sinon = require('sinon')

const expect = chai.expect

const networking = require('../lib/index')
const Networking = networking.Networking

describe('networking', function () {
  describe('default server', function () {
    it('should return and close', function (done) {
      const net = new Networking()
      const server = net.server

      net.listen(() => { })

      server.on('open', function () {
        server.close(done)
      })
    })

    describe('with promise', function () {
      it('should return and close', function (done) {
        const net = new Networking()
        const server = net.server

        net.listen(() => { }).then(() => {
          server.close(done)
        })
      })
    })
  })

  describe('createServer', function () {
    describe('fallthrough', function () {
      it('should return an empty server', function () {
        const net = new Networking()
        const server = net.createServer()

        expect(server._hasOpened).to.be.false
      })
    })

    describe('valid creation', function () {
      it('should return a new server', async function () {
        const net = new Networking()
        const server = await net.createServer(() => { })

        expect(server._hasOpened).to.be.true
        await server.close()
      })
    })
  })

  describe('closing', function () {
    describe('no callback', function () {
      it('should work', function (done) {
        this.timeout(10000)

        let net = new Networking()
        let connections = 0;
        let disconnections = 0;
        let pending = 4;

        net.listen(() => {});
        const server = net.server;

        function callback () {
          if (--pending) return;
          expect(connections).to.equal(2);
          expect(disconnections).to.equal(2);
          done();
        }

        const connect = () => {
          connections++
          callback()
        }

        const disconnect = () => {
          disconnections++
          callback()
        }

        server.on('open', connect)
        server.on('close', disconnect)

        // This isn't perfect
        net.createServer(() => { }, (_, server) => {
          connect()
          server.on('close', disconnect)
        })

        setTimeout(() => {
          net.close()
        }, 1500)
      })
    })

    describe('with callback', function () {
      it('should return', function (done) {
        const net = new Networking()
        net.listen(() => { })

        net.server.on('open', function () {
          net.close(done)
        })
      })
    })

    describe('with promise', function () {
      it('should return', function (done) {
        const net = new Networking()
        net.listen(() => { })

        net.server.on('open', function () {
          net.close().then(done).catch(done)
        })
      })
    })
  })

  describe('shutdown', function () {
    let _process;
    before(function () {
      _process = process
      process = Object.assign(
        new EventEmitter(),
        {
          argv: ['/node', ..._process.argv.slice(1)],
          cwd: _process.cwd,
          env: _process.env,
          exit () {},
          exitCode: 0,
          version: _process.version,
          stdout: _process.stdout,
          stderr: _process.stderr,
          emitWarning () { },
          nextTick(callback, ...args) { _process.nextTick(callback, ...args) }
        }
      )
    })

    after(function () {
      process = _process
    })

    describe('manual shutdown', function () {
      let exit = process.exit;

      after(function () {
        process.exit = exit
      })

      it('should exit with code 0', function (done) {
        process.exit = (code) => {
          expect(code).to.be.equal(0)
          done()
        }

        const net = new Networking()
        net.listen(() => { })

        net.server.on('open', function () {
          net.shutdown()
        })
      })
    })

    describe('closure', function () {
      describe('with closures', function () {
        let exit = process.exit;

        after(function () {
          process.exit = exit
        })

        it('should exit with code 0', function (done) {
          let spy = sinon.spy()

          process.exit = (code) => {
            expect(code).to.be.equal(0)
            expect(spy.called).to.be.true
            done()
          }

          const net = new Networking()
          net.listen(() => { })
          net.closure(() => {
            spy()
          })

          net.server.on('open', function () {
            net.shutdown()
          })
        })
      })

      describe('closure failure', function () {

        let exit = process.exit;

        after(function () {
          process.exit = exit
        })

        it('should throw an error', function (done) {
          let spy = sinon.spy()

          process.exit = (code) => {
            expect(code).to.be.equal(1)
            expect(spy.called).to.be.true
            done()
          }

          const net = new Networking()
          net.listen(() => { })
          net.closure(() => {
            spy()
            throw new Error('Who knows')
          })

          net.server.on('open', function () {
            net.shutdown()
          })
        })
      })
    })

    // FIXME: It exits before the timeout
    //
    // Will look into this
    xdescribe('timeout', function () {
      it('should exit as a fail', function (done) {
        this.timeout(networking.options.shutdownTimeout * 2)

        let spy = sinon.spy()

        process.exit = (code) => {
          expect(spy.called).to.be.false
          done()
        }

        const net = new Networking()
        net.set('shutdownTimeout', 150)

        net.listen(() => { })

        net.closure((_) => { })

        net.server.on('open', function () {
          net.shutdown()
        })
      })
    })
  })



  describe('getter and setter', function () {
    describe('get', function () {
      it('should return valid option', function () {
        const net = new Networking()
        expect(net.get('signals')).to.deep.eq(['SIGINT', 'SIGQUIT', 'SIGUSR2', 'SIGTERM'])
      })
    })

    describe('set', function () {
      describe('exitOnSignal', function () {
        let _process;
        before(function () {
          _process = process
          process = Object.assign(
            new EventEmitter(),
            {
              argv: ['/node', ..._process.argv.slice(1)],
              cwd: _process.cwd,
              env: _process.env,
              exit () {},
              exitCode: 0,
              version: _process.version,
              stdout: _process.stdout,
              stderr: _process.stderr,
              emitWarning () { },
              nextTick(callback, ...args) { _process.nextTick(callback, ...args) }
            }
          )
        })

        after(function () {
          process = _process
        })

        // Not sure on this
        it('should add a fake signal', function (done) {
          let count = 0
          const listener = () => {
            count++
            expect(count).to.be.lessThan(2)
          }

          process.on('exit', listener)

          const net = new Networking()
          net.set('exitOnSignal', true)

          process.emit('SIGINT', 1)
          process.removeListener('exit', listener)
          process.nextTick(done)
        })
      })

      describe('random option', function () {
        it('should set the value', function () {
          const net = new Networking()
          net.set('example', true)

          expect(net.get('example')).to.be.true
        })
      })
    })
  })
})
