## Haro
![Node.js CI](https://github.com/advtr-oss/haro/workflows/Node.js%20CI/badge.svg)

> !!!! VERY TEMPERAMENTAL! PLEASE NOTE THAT EVEN THOUGH THE TESTS MIGHT PASS NOT 
> EVERYTHING IS WORKING, AND THE API ITSELF IS NOT SET IN STONE! STABLE VERSIONS
> WILL BE TAGGED OR BRANCHED OUT TO ALLOW INSTALLATION WITHOUT BREAKING!

> Working title

Networking for advtr services in one location

### Installing

For now installation is only available by git

```bash
$ npm install git+https://github.com/advtr-oss/haro.git
```

### Roadmap

- [ ] Better closing
    - [X] exiting out should be optional, with a callback being passed to if required [`@see`](#fccb2b)
    - [ ] ~~error handling baked in i.e `uncaughtException` etc~~
    > Should not watch this, a very bad idea.
    - [ ] Graceful-shutdown of the sever should race a timeout, to know if we need to force destroy
    - [ ] Forceful-shutdown doesn't work 100%, will shutdown but isn't really required as `Closure` have a timeout, so does `Server.prototype.close` _May not be required_
- [ ] Better listening
    - [X] Stop any sever listening from causing .catch to be called
    - [X] Server to be more like a client/connection itself
    - [ ] Maybe some basic error handling
        - [ ] Retrying
        - [ ] Better error messages
 - [ ] Documentation
    - [ ] Code
    - [ ] Readme.md
    
i.e: 
```javascript
const express = require('express')
const networking = require('./lib/index')

const app = express();
...

networking.listen(app, 3000).then((server) => {
  ...
})

...
networking.close((err) => {
  ...
})
```
