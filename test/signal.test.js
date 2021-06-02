const EventEmitter = require('events')

const chai = require('chai')

const expect = chai.expect

const { SignalWatcher } = require('../lib/signal')

describe('signal', function () {

  /**
   * @type {SignalWatcher|undefined}
   * */
  let watcher;
  let _process;

  before(function () {
    _process = process
    process = Object.assign(
      new EventEmitter(),
      {
        argv: ['/node', ..._process.argv.slice(1)],
        cwd: _process.cwd,
        env: _process.env,
        exit () {},
        exitCode: 0,
        version: _process.version,
        stdout: _process.stdout,
        stderr: _process.stderr,
        emitWarning () { },
        nextTick(callback, ...args) { _process.nextTick(callback, ...args) }
      }
    )
  })

  after(function () {
    process = _process
  })

  afterEach(function () {
    if (watcher && watcher.listening) watcher.unlisten()
  })

  describe('listening to custom signals', function () {
    it('should call the listener', function (done) {
      const listener = (signal) => {
        expect(signal).to.be.equal('NETLISTEN')
        done()
      }

      watcher = new SignalWatcher({
        signals: ['NETLISTEN'],
        listener
      }).listen()

      process.emit('NETLISTEN')
    })
  })

  describe('listening to default close signals', function () {
    it('should call the listener', function (done) {
      let watcher

      const listener = (signal) => {
        expect(signal).to.be.equal('SIGINT')
        done()
      }

      watcher = new SignalWatcher({
        listener
      }).listen()

      process.emit('SIGINT', 'SIGUSR1')
    })
  })

  describe('stopping listeners', function () {
    it('should not call the listener', function (done) {
      let watcher

      let called = 0
      const listener = () => {
        called++

        if (called > 1) {
          expect.fail('Listens array should have flushed')
        } else if (called === 1) {
          done()
        }
      }

      watcher = new SignalWatcher({
        signals: ['STOPTEST'],
        listener
      }).listen()

      setTimeout(() => {
        process.emit('STOPTEST')
        watcher.unlisten()
        process.emit('STOPTEST')
      })
    })
  })
})
