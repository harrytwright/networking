# [1.0.0-beta.7](https://github.com/harrytwright/networking/compare/v1.0.0-beta.6...v1.0.0-beta.7) (2026-12-15)

### Features

* Add `isShuttingDown` getter ([ff08e06](https://github.com/harrytwright/networking/commit/ff08e06c39320faaecc9b7be788d9cfe7265c6ce))
* Add `removeClosure()` to drop a closure ([a324b0b](https://github.com/harrytwright/networking/commit/a324b0bb7ad63f78d5569a1b5a8d6f5e64d3c177))

# [1.0.0-beta.6](https://github.com/harrytwright/networking/compare/v1.0.0-beta.5...v1.0.0-beta.6) (2026-12-15)

### Bug Fixes

* Await closures when a server fails to close ([#56](https://github.com/harrytwright/networking/issues/56)) ([400f3ae](https://github.com/harrytwright/networking/commit/400f3aecda32fb26a7fb957bdf037cd628fcf137))

### BREAKING CHANGES

* `networking.close()` now fails with an `AggregateError`,
  even for a single error. Read the original errors from `err.errors`.

# [1.0.0-beta.5](https://github.com/harrytwright/networking/compare/v1.0.0-beta.4...v1.0.0-beta.5) (2026-12-15)

### Bug Fixes

* export one entry instance for CJS, ESM and TS ([#32](https://github.com/harrytwright/networking/issues/32)) ([dd86b81](https://github.com/harrytwright/networking/commit/dd86b81223e8d5ba01ad46c830a12bcd3f2a300e))
* keep attached servers' listeners and close ([#34](https://github.com/harrytwright/networking/issues/34)) ([9716c5e](https://github.com/harrytwright/networking/commit/9716c5ebda0dda373ae933fe44d9797eeb047af6)), closes [#19](https://github.com/harrytwright/networking/issues/19) [#20](https://github.com/harrytwright/networking/issues/20) [#21](https://github.com/harrytwright/networking/issues/21) [#18](https://github.com/harrytwright/networking/issues/18)
* let in-flight HTTP requests finish on close ([#36](https://github.com/harrytwright/networking/issues/36)) ([a9c56d3](https://github.com/harrytwright/networking/commit/a9c56d337cbcd57128f3638e10aab801ab116432)), closes [#16](https://github.com/harrytwright/networking/issues/16)
* pass port 0 through and warn on random port ([#38](https://github.com/harrytwright/networking/issues/38)) ([527c315](https://github.com/harrytwright/networking/commit/527c31551945911afa05a04d2cebac0a5509dd4a))
* Read npm 12 pack output in smoke test ([047da83](https://github.com/harrytwright/networking/commit/047da834e99d380b6c6f89c502fda228121f2c8b))
* Refuse to replace an attached server ([#46](https://github.com/harrytwright/networking/issues/46)) ([9fe74a3](https://github.com/harrytwright/networking/commit/9fe74a3f89a884fde07e82867d8f8462ccecc671))
* remove signal handlers when watcher stops ([#37](https://github.com/harrytwright/networking/issues/37)) ([b080d4f](https://github.com/harrytwright/networking/commit/b080d4f2590e2122acd895eb1b352f491bde6e8c)), closes [#22](https://github.com/harrytwright/networking/issues/22)
* **test:** Prevents worktree test from running in .claude/ ([fba08df](https://github.com/harrytwright/networking/commit/fba08df0d5aa0884b93cc9011dc5ffb8e217d0b5))
* treat unstarted servers as closed on close() ([#33](https://github.com/harrytwright/networking/issues/33)) ([684f69f](https://github.com/harrytwright/networking/commit/684f69fe635fbd94279ddbad251c250eaf92ba45))

### Features

* Add handle-dependabot skill ([dd4fa31](https://github.com/harrytwright/networking/commit/dd4fa313b2969dea49ab3f2fb36c2bf448d1a5df))
* Add watchSignals() for attached servers ([#45](https://github.com/harrytwright/networking/issues/45)) ([9343a17](https://github.com/harrytwright/networking/commit/9343a17e0fb795180107d04e4eafd5854a0cee76))
* **ci:** Add dependabot ([52f9eb3](https://github.com/harrytwright/networking/commit/52f9eb3ba61098f6d40acf339ee0ee1eed73cbc2))
* **ci:** Add trusted workflow for publishing ([18746bf](https://github.com/harrytwright/networking/commit/18746bf985a90a55799791a6442546ec0f549e4e))
* Export `SignalWatcher` ([0c6af5f](https://github.com/harrytwright/networking/commit/0c6af5f14e11df17c84379d6c64f2b1ffa9da01d))
* extend shutdown for slow closures ([#10](https://github.com/harrytwright/networking/issues/10)) ([669af47](https://github.com/harrytwright/networking/commit/669af4738951032029615b15ce87ce262a1212f1)), closes [#6](https://github.com/harrytwright/networking/issues/6)
* update repository URL ([03b3bef](https://github.com/harrytwright/networking/commit/03b3bef616807a0e0dc4b8ba6a4013e694986f12))

# [1.0.0-beta.4](https://github.com/harrytwright/networking/compare/v1.0.0-beta.3...v1.0.0-beta.4) (2023-09-26)

# [1.0.0-beta.3](https://github.com/harrytwright/networking/compare/v1.0.0-beta.1...v1.0.0-beta.3) (2023-05-02)

# [1.0.0-beta.1](https://github.com/harrytwright/networking/compare/v0.2.0-beta.2...v1.0.0-beta.1) (2023-04-20)

# [0.2.0-beta.2](https://github.com/harrytwright/networking/compare/v0.2.0-beta.1...v0.2.0-beta.2) (2021-11-25)

# [0.2.0-beta.1](https://github.com/harrytwright/networking/compare/v0.0.1-beta.7...v0.2.0-beta.1) (2021-10-11)

## [0.0.1-beta.7](https://github.com/harrytwright/networking/compare/v0.0.1-beta.6...v0.0.1-beta.7) (2021-06-02)

## [0.0.1-beta.6](https://github.com/harrytwright/networking/compare/v0.0.1-beta.5...v0.0.1-beta.6) (2021-06-01)

## [0.0.1-beta.5](https://github.com/harrytwright/networking/compare/v0.0.1-beta.4...v0.0.1-beta.5) (2021-01-29)

## [0.0.1-beta.4](https://github.com/harrytwright/networking/compare/v0.0.1-beta.3...v0.0.1-beta.4) (2021-01-29)

## [0.0.1-beta.3](https://github.com/harrytwright/networking/compare/v0.0.1-beta.2...v0.0.1-beta.3) (2020-11-03)

## [0.0.1-beta.2](https://github.com/harrytwright/networking/compare/v0.0.1-beta.1...v0.0.1-beta.2) (2020-10-23)

## 0.0.1-beta.1 (2020-10-22)
