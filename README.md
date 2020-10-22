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
    - [ ] exiting out should be optional, with a callback being passed to if required
    - [ ] error handling baked in i.e `uncaughtException` etc
- [ ] Better listening
    - [ ] Stop any sever listening from causing .catch to be called
    - [ ] Server to be more like a client/connection itself

i.e: 
```javascript
const express = require('express')
const networking = require('./index')

const app = express();
...

networking.listen(app, 3000).then((network) => {
  ...
})

...
networking.shutdown((err) => {
  ...
})
```
