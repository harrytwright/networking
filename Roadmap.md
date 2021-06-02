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
