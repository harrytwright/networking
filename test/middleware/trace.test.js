const chai = require('chai')
const chaiHttp = require('chai-http')

const express = require('express')

const expect = chai.expect;

chai.use(chaiHttp);

const trace = require('../../lib/middleware/trace')

describe('tracer', function () {

  let _app;

  before(function () {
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
