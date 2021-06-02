const { nanoid } = require('nanoid')
const tracer = require('cls-rtracer')

// see GH00001
const idFactory = () => nanoid()

/**
 * Export trace just using the middleware already provided
 *
 * TODO: Have this generate based on peer deps
 * */
const trace = module.exports = tracer.expressMiddleware({
  useHeader: true,
  headerName: 'X-SESSION-TOKEN',
  requestIdFactory: idFactory
})

/**
 * Get the current trace id
 *
 * @return {string}
 * */
trace.id = () => tracer.id()
