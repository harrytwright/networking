@harrytwright/networking

![Node.js CI](https://github.com/advtr-oss/haro/workflows/Node.js%20CI/badge.svg)

> !!!! VERY TEMPERAMENTAL! PLEASE NOTE THAT EVEN THOUGH THE TESTS MIGHT PASS NOT 
> EVERYTHING IS WORKING, AND THE API ITSELF IS NOT SET IN STONE! STABLE VERSIONS
> WILL BE TAGGED OR BRANCHED OUT TO ALLOW INSTALLATION WITHOUT BREAKING!


Networking for advtr services in one location

### Prerequisites

- Node version >= 14

> For < 14 please use `npm install --tag lts @harrytwright/networking` 

### Installing

```bash
$ npm install --tag beta @harrytwright/networking
```

### Usage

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
