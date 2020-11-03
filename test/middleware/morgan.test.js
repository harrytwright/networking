const chai = require('chai')
const chaiHttp = require('chai-http')

const express = require('express')

const expect = chai.expect;

chai.use(chaiHttp);

const morgan = require('../../lib/middleware/morgan')
const trace = require('../../lib/middleware/trace')

describe('morgan', function () {

  let logger;

  before(function () {
    logger = {
      records: [],
      http: function() {
        this.records.push([...arguments])
      }
    }
  })


  beforeEach(function () {
    if (logger) logger.records = []
  })

  it('should log the correct request', async function () {
    // No need to use server here since this is just for morgan
    const _app = createServer((req, res, next) => {
      res.set('X-SESSION-TOKEN', trace.id())
      return res.status(200).send('Response')
    }, [ trace, morgan(logger) ])

    await chai.request(_app).get('/').set('X-SESSION-TOKEN', '1234567890-');
    expect(logger.records).to.have.length(1)
    expect(logger.records[0][1].trace).to.be.equal('1234567890-')
  });

  it('should use the remote address for proxy', async function () {
    // No need to use server here since this is just for morgan
    const _app = createServer((req, res, next) => {
      res.set('X-SESSION-TOKEN', trace.id())
      return res.status(200).send('Response')
    }, [ trace, morgan(logger) ])

    _app.set('trust proxy', true)

    await chai.request(_app).get('/').set('X-SESSION-TOKEN', '1234567890-');
    expect(logger.records).to.have.length(1)
    expect(logger.records[0][1].trace).to.be.equal('1234567890-')
  });

  it('should log query params', async function () {
    // No need to use server here since this is just for morgan
    const _app = createServer((req, res, next) => {
      return res.status(200).send('Response')
    }, [ trace, morgan(logger) ])

    await chai.request(_app).get('/?input=h&location=1,-1')
    expect(logger.records).to.have.length(1)
    expect(logger.records[0][1].query.input).to.be.equal('h')
  })

  it('should log params', async function () {
    const _app = createServer((req, res, next) => {
      return res.status(200).send('Response')
    }, [ trace, morgan(logger) ], '/search/:location')

    await chai.request(_app).get('/test/search/halifax')
    expect(logger.records).to.have.length(1)
    expect(logger.records[0][1].params.location).to.be.equal('halifax')
  })
});

function createServer(fn, plugins, route) {
  const app = express()
  if (plugins) {
    plugins.forEach((plugin) => {
      app.use(plugin)
    })
  }

  if (route) {
    let router = express.Router()
    router.get(route, fn)
    app.use('/test', router)
  } else {
    app.use(fn)
  }

  return app
}
