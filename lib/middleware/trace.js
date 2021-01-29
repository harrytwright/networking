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

const trace = module.exports = tracer.expressMiddleware({
  useHeader: true,
  headerName: 'X-SESSION-TOKEN',
  requestIdFactory: idFactory
})

trace.id = () => tracer.id()
