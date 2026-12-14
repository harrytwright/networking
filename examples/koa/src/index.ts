// #region app
import Koa from 'koa'
import networking from '@harrytwright/networking'

const port = Number(process.env.PORT ?? 3000)

const app = new Koa()
app.use((context) => {
  context.body = { status: 'ok' }
})
// #endregion app

// #region listen
networking.closure(() => { console.log('Closure ran') })

await networking.listen(app.callback(), { port, host: '127.0.0.1' })
console.log(`Listening on port ${port}`)
// #endregion listen
