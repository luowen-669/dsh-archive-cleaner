import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'
import { fileURLToPath } from 'node:url'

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
  const source = fs.readFileSync(path.join(root, 'client.js'), 'utf8')
  let id
  vm.runInNewContext(source, { window: { __ModuleLoader__: { load(definition) { id = definition.id } } } })
  assert.equal(id, main.name)
  assert.match(fs.readFileSync(path.join(root, 'cordis.patch.yml'), 'utf8'), new RegExp(`^\\s+name: ${main.name}$`, 'm'))
})

test('plugin-page descriptions keep the npm update mechanism without product comparisons', () => {
  const readMeta = language => JSON.parse(fs.readFileSync(path.join(root, 'locale', `${language}.json`), 'utf8')).meta
  const zh = readMeta('zh')
  const en = readMeta('en')
  assert.match(zh.description, /更新由 DSH 插件管理器通过 npm 内置检查并更新。/)
  assert.match(en.description, /Updates are handled by DSH's built-in plugin manager through npm\./)
  for (const meta of [zh, en]) {
    assert.doesNotMatch(meta.description, /QQ|腾讯|Tencent/i)
    assert.doesNotMatch(meta.description, /\bsame mechanism\b|相同/i)
  }
})

test('legacy standalone updater, window wrappers, and companion bundle are removed', () => {
  const main = pkg('.')
  assert.equal(main.scripts['update:standalone'], undefined)
  assert.equal(main.files.some(entry => String(entry).includes('updater') || String(entry).includes('update-standalone')), false)
  for (const relative of [
    'lib/updater.js',
    'scripts/update-standalone.mjs',
    'updater',
    'Update-ArchiveCleaner.cmd',
    'Update-ArchiveCleaner.ps1',
  ]) {
    assert.equal(fs.existsSync(path.join(root, relative)), false, `${relative} must not exist`)
  }
  const host = fs.readFileSync(path.join(root, 'index.js'), 'utf8')
  assert.doesNotMatch(host, /standalone-update|runStandaloneUpdater|createUpdater|lib\/updater/)
  const client = fs.readFileSync(path.join(root, 'client.js'), 'utf8')
  assert.doesNotMatch(client, /plugins\.detail\.section|detail-updater|update-standalone|Update-ArchiveCleaner/)
})
