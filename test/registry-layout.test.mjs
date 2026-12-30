import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'
import { fileURLToPath } from 'node:url'
import { PACKAGE_NAME, REPO, REPO_URL } from '../lib/updater.js'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const pkg = name => JSON.parse(fs.readFileSync(path.join(root, name, 'package.json'), 'utf8'))

test('public package and client module share a name that no local path alias can replace', () => {
  const main = pkg('.')
  assert.equal(main.name, 'dsh-archive-cleaner-luowen')
  assert.equal(main.author, 'dsh-archive-cleaner-luowen contributors')
  assert.match(main.homepage, /^https:\/\/github\.com\/luowen-669\/dsh-archive-cleaner-luowen#readme$/)
  assert.equal(main.bugs.url, 'https://github.com/luowen-669/dsh-archive-cleaner-luowen/issues')
  assert.equal(main.repository.url, 'git+https://github.com/luowen-669/dsh-archive-cleaner-luowen.git')
  assert.equal(main.private, undefined)
  assert.equal(main.dsh?.client?.platform, 'web')
  assert.equal(main.exports['./client'], './client.js')
  assert.equal(main.dsh.bundle.patch, './cordis.patch.yml')
  assert.equal(pkg('updater').name, 'dsh-archive-cleaner-updater')
  const source = fs.readFileSync(path.join(root, 'client.js'), 'utf8')
  let id
  vm.runInNewContext(source, { window: { __ModuleLoader__: { load(definition) { id = definition.id } } } })
  assert.equal(id, main.name)
  assert.match(fs.readFileSync(path.join(root, 'cordis.patch.yml'), 'utf8'), new RegExp(`^\\s+name: ${main.name}$`, 'm'))
})

test('the existing v1 companion updates only the exact package it was built for', () => {
  const source = fs.readFileSync(path.join(root, 'updater', 'client.js'), 'utf8')
  assert.match(source, /pkg\.name === ['"]dsh-archive-cleaner-luowen['"]/)
  assert.match(source, /const isOurs = pkg !== undefined && pkg\.name === 'dsh-archive-cleaner-luowen'/)
  assert.doesNotMatch(source, /pkg\.name === ['"]dsh-archive-cleaner['"]/)
})

test('the source-install updater targets the renamed repository and package', () => {
  assert.equal(REPO, 'luowen-669/dsh-archive-cleaner-luowen')
  assert.equal(REPO_URL, 'https://github.com/luowen-669/dsh-archive-cleaner-luowen')
  assert.equal(PACKAGE_NAME, 'dsh-archive-cleaner-luowen')
})
