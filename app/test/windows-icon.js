'use strict';

// Run after packaging. Windows shortcuts read the icon of the inner EXE.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { build } = require('../package.json');

const dist = path.resolve(__dirname, '..', build.directories.output);
const icon = fs.readFileSync(path.join(dist, '.icon-ico', 'icon.ico'));
const count = icon.readUInt16LE(4);
assert.ok(count > 0);
const images = Array.from({ length: count }, (_, index) => {
  const entry = 6 + 16 * index;
  const size = icon.readUInt32LE(entry + 8);
  const offset = icon.readUInt32LE(entry + 12);
  assert.ok(size && offset + size <= icon.length);
  return icon.subarray(offset, offset + size);
});
const files = process.argv.slice(2);
if (!files.length) files.push(path.join(dist, 'win-unpacked', build.productName + '.exe'));
for (const file of files) {
  const executable = fs.readFileSync(file);
  assert.ok(images.every(image => executable.includes(image)), 'Ícone ausente em ' + file);
  console.log('OK Ícone incorporado em', file);
}
