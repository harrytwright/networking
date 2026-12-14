// #region app
import { Hono } from 'hono'
import { getRequestListener } from '@hono/node-server'
import networking from '@harrytwright/networking'

const port = Number(process.env.PORT ?? 3000)

const app = new Hono()
app.get('/', (context) => context.json({ status: 'ok' }))
// #endregion app

// #region listen
networking.closure(() => { console.log('Closure ran') })

await networking.listen(getRequestListener(app.fetch), { port, host: '127.0.0.1' })
console.log(`Listening on port ${port}`)
// #endregion listen
