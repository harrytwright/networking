const { spawnSync } = require('child_process')
const path = require('path')

const packageTestsDirectory = path.join(__dirname, '..', 'test', 'package')
const tscBin = require.resolve('typescript/bin/tsc')
const checks = [
  ['commonjs.cjs'],
  ['esm.mjs'],
  [tscBin, '-p', 'tsconfig.commonjs.json'],
  [tscBin, '-p', 'tsconfig.commonjs-interop.json'],
  [tscBin, '-p', 'tsconfig.node16.json']
]

for (const args of checks) {
  const { status } = spawnSync(process.execPath, args, { cwd: packageTestsDirectory, stdio: 'inherit' })
  if (status !== 0) {
    console.error(`Package check failed: node ${args.map(arg => path.basename(arg)).join(' ')}`)
    process.exit(1)
  }
}
