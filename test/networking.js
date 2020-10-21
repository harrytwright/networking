const format = require('util').format

const chai = require('chai')
const chaiHttp = require('chai-http')

const express = require('express')

const expect = chai.expect;

chai.use(chaiHttp);

const server = require('../index')
const { trace, morgan } = server.middleware

process.on('log', (level, namespace, ctx, message, ...args) => {
  if (level === 'warn' || level === 'error') process.emitWarning(format(message, args), ctx)
})

describe('networking', function () {

  describe('tracer', function () {

    let _app, _server;

    before(function (done) {
      _app = createServer((req, res, next) => {
        res.set('X-SESSION-TOKEN', trace.id())
        return res.status(200).send('Response')
      }, [ trace ])

      _server = server.listen(_app)
      _server.then(() => {
        done()
      })
    })

    after(function (done) {
      _server._close(done)
    })

    it('should return a session-token', async function () {
      const res = await chai.request(_app).get('/').set('X-SESSION-TOKEN', '1234567890-');
      expect(res).to.have.header('X-SESSION-TOKEN', '1234567890-')
    });
  });

  describe('server', function () {

    let _app, _server;

    before(function (done) {
      _app = createServer((req, res, next) => {
        return res.status(200).send('Response')
      })

      _server = server.listen(_app)
      _server.then(() => {
        done()
      })
    })

    after(function (done) {
      _server._close(done)
    })

    it('should return the response', async function () {
      const res = await chai.request(_app).get('/')
      expect(res).to.have.header('content-type', 'text/html; charset=utf-8')
      expect(res.text).to.be.equal('Response')
    });

  });

  describe('morgan', function () {

    let _app, _server, logger;

    before(function (done) {
      logger = {
        records: [],
        http: function() {
          this.records.push([...arguments])
        }
      }

      _app = createServer((req, res, next) => {
        res.set('X-SESSION-TOKEN', trace.id())
        return res.status(200).send('Response')
      }, [ trace, morgan(logger) ])

      _server = server.listen(_app)
      _server.then(() => {
        done()
      })
    })

    after(function (done) {
      _server._close(done)
    })

    beforeEach(function () {
      if (logger) logger.records = []
    })

    it('should log the correct request', async function () {
      const res = await chai.request(_app).get('/').set('X-SESSION-TOKEN', '1234567890-');
      expect(logger.records).to.have.length(1)
      expect(logger.records[0][1].trace).to.be.equal('1234567890-')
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
