import Koa from 'koa'
import networking from '@harrytwright/networking'

const port = Number(process.env.PORT ?? 3000)

const app = new Koa()
app.use((context) => {
  context.body = { status: 'ok' }
})

// #region koa
networking.closure(() => { console.log('Closure ran') })

await networking.listen(app.callback(), { port })
console.log(`Listening on port ${port}`)
// #endregion
