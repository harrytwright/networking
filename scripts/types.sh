#!/bin/bash

# Delete old types
rm -rf ./types && rm -rf ./index.d.ts

# Create tsconfig
cat << EOF >> tsconfig.json
{
  // Change this to match your project
  "include": ["lib/**/*"],
  "exclude": ["node_modules"],
  "compilerOptions": {
    // Tells TypeScript to read JS files, as
    // normally they are ignored as source files
    "allowJs": true,
    // Generate d.ts files
    "declaration": true,
    // This compiler run should
    // only output d.ts files
    "emitDeclarationOnly": true,
    // Types should go into this directory.
    // Removing this would place the .d.ts files
    // next to the .js files
    "outDir": "types",
    "module": "commonjs",
  }
}
EOF

# Move original package.json to tmp
cp package.json tmp.package.json

# Add types to package.json
node > tmp.js << EOF
const fs = require('fs')
const pkg = require('./package.json')

pkg.types = './index.d.ts'

fs.writeFileSync('./package.json', JSON.stringify(pkg, '', 2))
EOF

# Run transpiler
npx tsc

# Add entrypoint
cat << EOF >> index.d.ts
declare const _exports: import("./types/networking").Networking;
export = _exports;
EOF

# Remove any files
rm -rf ./tmp.js

# Cleanup typescript
perl -pi -e 's/(get (?:Server|Networking)\(\)):/$1: typeof/g' ./types/networking.d.ts
find ./types -name "*.d.ts" | xargs perl -pi -e 's/(, ...args: any\[\])//g'
