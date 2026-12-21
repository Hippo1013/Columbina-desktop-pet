'use strict'
const assert=require('node:assert/strict'),fs=require('node:fs')
const src=require('node:module').createRequire(require.resolve('../../motion/source/build.cjs'))
const {PNG}=src('pngjs'), {png}=src('./build.cjs')
const file=process.argv[2]
const {width,height,data}=PNG.sync.read(fs.readFileSync(file))
const output=png({width,height,data})
assert(PNG.sync.read(output).data.equals(data))
fs.writeFileSync(file,output)
