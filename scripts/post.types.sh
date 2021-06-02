#!/bin/bash

# Delete old types
rm -rf ./types && rm -rf ./index.d.ts

rm -rf ./tsconfig.json

cp tmp.package.json package.json

rm tmp.package.json
