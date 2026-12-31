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
  assert.equal(main.name, 'dsh-archives-manager')
  assert.equal(main.author, 'dsh-archives-manager contributors')
  assert.match(main.homepage, /^https:\/\/github\.com\/luowen-669\/dsh-archives-manager#readme$/)
  assert.equal(main.bugs.url, 'https://github.com/luowen-669/dsh-archives-manager/issues')
  assert.equal(main.repository.url, 'git+https://github.com/luowen-669/dsh-archives-manager.git')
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
  assert.match(zh.description, /可将已归档会话备份到自选目录后再移除归档，并可恢复、可删除备份，或直接永久删除已归档会话。/)
  assert.match(zh.description, /备份包含会话日志、子代理与分支会话、被引用的托管附件（含文件别名）及原工作区归属；备份写入并逐个校验成功后才移除原会话。/)
  assert.match(zh.description, /仍在内存中的已归档会话会先通过跟踪句柄安全释放后再备份；恢复不会覆盖已存在的会话。/)
  assert.match(zh.description, /永久删除会清除这些会话的日志与相关缓存、归档\/置顶标记、它们在工作区中的会话登记，以及仅被这些被删会话引用、未被其他会话引用的附件，并回收其占用的磁盘空间/)
  assert.match(zh.description, /确认删除后，插件会先尝试停止仍在运行或仍占用文件的已归档会话，并释放其文件占用；无法停止或释放的会话将被跳过。如果删除是由智能体调用 archived_sessions 工具发起的，发起该调用的会话本身始终会被跳过，不会被删除。/)
  assert.match(zh.description, /通过本插件执行的所有删除均不可撤销，被删除的会话无法恢复。停用插件只会隐藏界面入口和智能体工具，不会删除或改动已有数据与归档状态。/)
  assert.match(zh.description, /更新由 DSH 自带的插件管理器通过 npm 检查并安装：有新版本时，插件页面会显示更新按钮；如果没有出现，请切到“版本信息”页签再检查一次。/)
  assert.match(en.description, /back up archived sessions to a folder you choose, then remove those sessions from DSH; backups can be restored or deleted, or archived sessions can be permanently deleted directly\./)
  assert.match(en.description, /referenced managed attachments \(including file aliases\), and the original workspace membership\. The originals are removed only after the backup is written and verified file by file\./)
  assert.match(en.description, /Archived sessions still in memory are safely released through their tracked handles before being backed up; restoring never overwrites an existing session\./)
  assert.match(en.description, /Permanent deletion removes those sessions’ logs and related caches, their archive\/pin markers and their entries in the workspace’s session list, and attachments referenced only by the deleted sessions and by no other session, reclaiming the disk space they use\./)
  assert.match(en.description, /Once the deletion is confirmed, the plugin first tries to stop archived sessions that are still running or still hold files open and release their file handles; any session that cannot be stopped or released is skipped\. If an agent initiates deletion through the archived_sessions tool, the calling session itself is always skipped and never deleted\./)
  assert.match(en.description, /All deletions performed through this plugin are irreversible; deleted sessions cannot be recovered\. Disabling the plugin only hides its UI entry points and the agent tool; it neither deletes nor modifies existing data or archive state\./)
  assert.match(en.description, /built-in plugin manager checks for and installs updates through npm: when a newer version is available, an update button appears on the plugin page; if it does not appear, switch to the Version information tab and check again\./)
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
  assert.match(zh, /通过本插件执行的所有删除均不可撤销，确认前不会写入任何数据/)
  assert.match(zh, /确认删除后，插件会先尝试停止仍在运行或仍占用文件的已归档会话，并释放其文件占用；无法停止或释放的会话将被跳过。/)
  assert.match(zh, /发起该调用的会话本身始终会被跳过，不会被删除。/)
  assert.match(en, /All deletions performed through this plugin are irreversible, and nothing is written before you confirm on the red confirmation screen/)
  assert.match(en, /Once the deletion is confirmed, the plugin first tries to stop archived sessions that are still running or still hold files open and release their file handles; any session that cannot be stopped or released is skipped\./)
  assert.match(en, /the calling session itself is always skipped and never deleted\./)
  for (const retired of ['维护者发版', '从 GitHub Release', '从本地目录更新', '### 更新插件', '可无障碍操作', '已归档但仍在内存里的 Agent', '## 开发与测试', '设置 → 插件', '自然变冷', '执行本次删除的会话不会被删除']) {
    assert.equal(zh.includes(retired), false, `README.md must not contain ${retired}`)
  }
  for (const retired of ['Maintainer releases', 'From a GitHub Release', 'Reloading a linked development checkout', 'Updating the plugin', 'Accessible interaction', 'Archived agents that are still resident', 'Development and testing', 'Settings → Plugins', 'the session running this deletion is never deleted']) {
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
