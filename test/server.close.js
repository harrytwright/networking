const http = require('http')
const EventEmitter = require('events')

require('cls-hooked')

const chai = require('chai')
const chaiHttp = require('chai-http')

const express = require('express')

const expect = chai.expect;

chai.use(chaiHttp);


describe('server.close', function () {

  let server;

  // cut off process from script so that it won't quit the test runner
  // while trying to run through the myriad of cases
  const _process = process;
  before(() => {
    process = Object.assign(
      new EventEmitter(),
      {
        argv: ['/node', ..._process.argv.slice(1)],
        cwd: _process.cwd,
        env: _process.env,
        exit () {},
        exitCode: 0,
        version: _process.version,
        stdout: { write (_, cb) { cb() } },
        stderr: { write () {} },
        emitWarning () { },
        nextTick(callback, ...args) { _process.nextTick(callback, ...args) }
      }
    )

    const Server = require('../lib/server')
    server = new Server()
  })

  // needs to put process back in its place
  // in order for tap to exit properly
  after(() => {
    process = _process
  })

  describe('manual close', function () {
    let _server, _exit;

    before(function (done) {
      _server = server.listen(createServer((req, res, next) => {
        return res.status(200).send('Response')
      }))

      _server.isShuttingDown = false

      _server.then(() => {
        done()
      })
    })

    after(function () {
      if (!!_exit) process.exit = _exit
    })

    it('should exit with code 0', function (done) {
      _exit = process.exit
      process.exit = (code) => {
        expect(code).to.be.eq(0, 'should default to error code 0')
        done()
      }

      _server.close()
    });
  });

  describe('listening for signal', function () {
    let _server, _exit;

    before(function (done) {
      _server = server.listen(createServer((req, res, next) => {
        return res.status(200).send('Response')
      }))

      _server.isShuttingDown = false

      _server.then(() => {
        done()
      })
    })

    after(function () {
      if (!!_exit) process.exit = _exit
    })

    it('should exit with code 0', function (done) {
      _exit = process.exit
      process.exit = (code) => {
        expect(code).to.be.eq(0, 'should default to error code 0')
        done()
      }

      process.emit('SIGQUIT', 'SIGQUIT')
    });
  });

  describe('force close', function () {
    let _app, _server, _exit;

    before(function (done) {
      _app = createServer((req, res, next) => {
        // don't return anything here
      })

      _server = server.listen(_app, 31670)

      _server.isShuttingDown = false

      _server.then(() => {
        done()
      })
    })

    after(function () {
      if (!!_exit) process.exit = _exit
    })

    xit('should close forcefully', function () {
      this.timeout(10000);

      let req = http.get('http://localhost:31670/')

      _exit = process.exit
      process.exit = (code) => {
        expect(code).to.be.eq(1, 'should default to error code 1')
        done()
      }

      setTimeout(() => {
        process.emit('SIGQUIT', 'SIGQUIT')
      }, 1000)
    });
  });
});

function createServer(fn, plugins) {
  const app = express()
  if (plugins) {
    plugins.forEach((plugin) => {
      app.use(plugin)
    })
  }
  app.use(fn)
  return app
}
