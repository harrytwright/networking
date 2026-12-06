@harrytwright/networking

![Node.js CI](https://github.com/advtr-oss/haro/workflows/Node.js%20CI/badge.svg)

> !!!! VERY TEMPERAMENTAL! PLEASE NOTE THAT EVEN THOUGH THE TESTS MIGHT PASS NOT 
> EVERYTHING IS WORKING, AND THE API ITSELF IS NOT SET IN STONE! STABLE VERSIONS
> WILL BE TAGGED OR BRANCHED OUT TO ALLOW INSTALLATION WITHOUT BREAKING!


Networking for advtr services in one location

### Prerequisites

- Node version >= 20

> Node 14, 16 and 18 should still work. CI only checks that the built package loads on them, the tests run on Node 20 and later.

> For < 14 please use `npm install --tag lts @harrytwright/networking`. Please note this is th previous version of the system

### Installing

```bash
$ npm install --tag beta @harrytwright/networking
```

### Usage

```javascript
const express = require('express')
const networking = require('@harrytwright/networking')

const app = express();
// ...

networking.listen(app, { port: 3000 }).then((server) => {
  // ...
})

// ...
networking.close((err) => {
  // ...
})
```
