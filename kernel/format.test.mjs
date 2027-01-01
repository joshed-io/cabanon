import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {vocabulary} from './vocabulary.mjs'
test('format lists the shared catalogue',()=>assert.ok(readFileSync(new URL('FORMAT.md',import.meta.url),'utf8').endsWith(vocabulary()+'\n')))
