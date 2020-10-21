const { checkForCLSTracer } = require('../utils/unsupported')

// This will only be used for node {14|15}.X.X
const { nanoid } = require('nanoid')

var tracer;
if (checkForCLSTracer()) {
  tracer = require('tracer-cls')
} else {
  tracer = require('tracer-node')
}

const trace = module.exports = tracer.expressMiddleware({
  useHeader: true,
  headerName: 'X-SESSION-TOKEN',
  requestIdFactory: nanoid
})

trace.id = () => tracer.id()
