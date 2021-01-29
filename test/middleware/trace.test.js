const chai = require('chai')
const chaiHttp = require('chai-http')

const express = require('express')

var requireInject = require('require-inject');

const expect = chai.expect;

chai.use(chaiHttp);

describe('tracer', function () {

  describe('simple response', function () {
    let _app, trace;

    before(function () {
      trace = requireInject('../../lib/middleware/trace', {
        'nanoid': requireInject('nanoid')
      })

      _app = createServer((req, res, next) => {
        res.set('X-SESSION-TOKEN', trace.id())
        return res.status(200).send('Response')
      }, [ trace ])
    })

    it('should return a session-token', async function () {
      const res = await chai.request(_app).get('/').set('X-SESSION-TOKEN', '1234567890-');
      expect(res).to.have.header('X-SESSION-TOKEN', '1234567890-')
    });

    it('should return null for out of context', function () {
      expect(trace.id()).to.be.undefined
    })
  })

  describe('GH00001', function () {
    let _app, trace;

    before(function () {
      trace = requireInject('../../lib/middleware/trace', {
        'nanoid': requireInject('nanoid')
      })

      _app = createServer((req, res, next) => {
        res.set('X-SESSION-TOKEN', trace.id())
        return res.status(200).json({
          name: 'test',
          status: 200,
          hello: 'world'
        })
      }, [ trace ])
    })

    it('should return a session-token', async function () {
      const res = await chai.request(_app).get('/').set('X-SESSION-TOKEN', '1234567890-');
      expect(res).to.have.header('X-SESSION-TOKEN', '1234567890-')
      expect(res).to.be.json
    });

    it('should return null for out of context', function () {
      expect(trace.id()).to.be.undefined
    })
  })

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
