const { checkForCLSTracer } = require('../utils/unsupported')

// This will only be used for node {14|15}.X.X
const { nanoid } = require('nanoid')

let tracer
if (checkForCLSTracer()) {
  tracer = require('tracer-cls')
} else {
  tracer = require('tracer-node')
}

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
