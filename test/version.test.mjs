import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { VERSION } from '../docs/js/version.js';
test('the app, package.json and the changelog agree on the version', () => {
  assert.equal(VERSION, JSON.parse(readFileSync('package.json', 'utf8')).version);
  assert.equal(/^## (\S+),/m.exec(readFileSync('CHANGELOG.md', 'utf8'))[1], VERSION);
});
