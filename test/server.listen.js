const http = require('http')

const chai = require('chai')
const chaiHttp = require('chai-http')

const express = require('express')

const expect = chai.expect;

chai.use(chaiHttp);

const server = require('../index')

describe('server.listen', function () {

  let _app;

  before(function () {
    _app = createServer((req, res, next) => {
      return res.status(200).send('response')
    }, [])
  })

  // Clean up if any tests fail
  afterEach(function (done) {
    if (server._state === server.STATES.OPEN) return server._close(done)
    done()
  })

  describe('passing pre-set port', function () {
    it('should not throw an error', function (done) {
      server.listen(_app, 3001).then((s) => {
        expect(s).to.not.be.null
        server._close(done)
      }).catch((err) => {
        expect.fail(err.message)
        server._close(done)
      })
    });
  });

  describe('generating a port', function () {
    it('should not throw an error', function (done) {
      server.listen(_app).then((s) => {
        expect(s).to.not.be.null
        s._close(done)
      }).catch((err) => {
        expect.fail(err.message)
        server._close(done)
      })
    });
  });

  describe('listening with valid port', function () {
    it('should return response', function (done) {
      server.listen(_app, 3000).then((server) => {
        http.get('http://localhost:3000/', (res) => {
          expect(res).to.have.header('content-type', 'text/html; charset=utf-8')
          res.resume()
          server._close(done)
        })
      })
    });
  });

  describe('existing port', function () {
    let _server;

    before(function (done) {
      _server = server.listen(_app, 12345)
      _server.then(() => {
        done()
      })
    })

    after(function (done) {
      _server._close(done)
    })

    it('should catch the error', function () {
      server.listen(_app, 12345).catch((err) => {
        expect(err).to.not.be.null
      })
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
