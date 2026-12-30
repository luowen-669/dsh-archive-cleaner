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

test('plugin-page descriptions are concise, accurate, and explain built-in updates', () => {
  const readMeta = language => JSON.parse(fs.readFileSync(path.join(root, 'locale', `${language}.json`), 'utf8')).meta
  const zh = readMeta('zh')
  const en = readMeta('en')
  assert.match(zh.description, /回收其占用的磁盘空间/)
  assert.match(zh.description, /确认删除后，仍在运行或占用文件的已归档会话会先尝试停止并释放；无法释放的会话会跳过，执行本次删除的会话不会被删除。/)
  assert.match(zh.description, /更新由 DSH 插件管理器通过 npm 内置检查并更新。若有更新，本界面会显示升级按钮；如果未出现，请打开“版本信息”重新检查。/)
  assert.match(en.description, /After you confirm, archived sessions that are still running or holding open files are stopped and released first when possible; sessions that cannot be released are skipped, and the session running this deletion is never deleted\./)
  assert.match(en.description, /DSH's built-in plugin manager checks for and installs updates through npm\. If an update is available, an upgrade button appears on this page; if it does not appear, open Version information to check again\./)
  for (const meta of [zh, en]) {
    assert.doesNotMatch(meta.description, /QQ|腾讯|Tencent/i)
    assert.doesNotMatch(meta.description, /\bsame mechanism\b|相同/i)
    assert.doesNotMatch(meta.description, /\bcold\b|natural(ly)? cold|变冷|安装后重启一次/)
  }
})

test('README overview keeps only user-facing installation and usage guidance', () => {
  const zh = fs.readFileSync(path.join(root, 'README.md'), 'utf8')
  const en = fs.readFileSync(path.join(root, 'README.en.md'), 'utf8')
  assert.match(zh, /### 从 npm 安装/)
  assert.match(zh, /### 从 GitHub 上安装/)
  assert.match(en, /### Install from npm/)
  assert.match(en, /### Install from GitHub/)
  assert.match(zh, /确认删除后，仍在运行或占用文件的已归档会话会先尝试停止并释放；无法释放的会话会跳过，执行本次删除的会话不会被删除。/)
  assert.match(en, /After you confirm, archived sessions that are still running or holding open files are stopped and released first when possible; sessions that cannot be released are skipped, and the session running this deletion is never deleted\./)
  for (const retired of ['维护者发版', '从 GitHub Release', '从本地目录更新', '### 更新插件', '可无障碍操作', '已归档但仍在内存里的 Agent', '## 开发与测试', '设置 → 插件', '自然变冷']) {
    assert.equal(zh.includes(retired), false, `README.md must not contain ${retired}`)
  }
  for (const retired of ['Maintainer releases', 'From a GitHub Release', 'Reloading a linked development checkout', 'Updating the plugin', 'Accessible interaction', 'Archived agents that are still resident', 'Development and testing', 'Settings → Plugins']) {
    assert.equal(en.includes(retired), false, `README.en.md must not contain ${retired}`)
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
