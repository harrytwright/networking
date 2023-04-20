### Roadmap

- [ ] Change networking to act more like a factory
- [ ] Have a set Server life cycle in writing
  > Have the events in order and change it, so we also pass back out all the correct events 
- [ ] Test w/ `express`, `fastify`
  > `fastify` will require the re-adding of `setHTTP`
- [ ] Add a `onClose` property for each server that can be run
  > Either w/ all sockets or one socket at a time

### Lifecycle

#### Server

```text                                                                                         
                 new Server()                                                                 
                      |                                                                       
     setRawServer() <-+-> listen(listener[,opts][,callback])                                  
                  |       |                                                                   
                  |       +-> private serve() // This is the where the raw servers are created
                  |           |                                                               
                  +-----------+-> handleServerLifecycle()                                     
                                           |                                                  
                      server.on('error') <-+-> server.on('listening')                         
                                       |       |                                              
 onError(error[,emitError: boolean]) <-+       +-> private onListening()                      
                                   |   |       |   |                                          
                  ?emit('error') <-+   |       |   +-> emit('listening')                      
                                       |       |                                              
                    Promise.reject() <-+       +-> Promise.resolve()
```

### API

```typescript
import networking, { Server } from '@harrytwright/networking'

const listener = (req: http.Request, res: http.Response) => {
  // ...
}

// Network has a default server initalised, just call listen and run
networking.listen(listener)
  .then((server: Server) => {
      // ...
  })

// If you wish to use multiple servers
import * as express from 'express'

const app1 = express()
const app2 = express()

Promise.all([
  networking.listen(app1, { port: '3000' }),
  networking.createServer(app2, { port: '8080' })  
]).then(([server1, server2]: Server[]) => {
  // ...
})

// If you wish to have us handle a fastify server

import Fastify from 'fastify'

const fastify = Fastify({
  logger: true
})

const server = networking.createServer()
server.setHTTP(fastify.server)

Promise.all([
  networking.listen(listener), 
  fastify.listen({ port: '3000' })
]).then(([server, fasitifyAddress]: [Server, string]) => {
    
})

```
