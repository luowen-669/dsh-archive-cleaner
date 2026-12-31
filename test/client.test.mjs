import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import vm from 'node:vm'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const source = fs.readFileSync(path.join(root, 'client.js'), 'utf8')
const packageJson = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'))

function loadFactory() {
  let loaded
  const window = { __ModuleLoader__: { load(definition) { loaded = definition } } }
  vm.runInNewContext(source, { window, URL, Intl, Date, Set, Map, Object, Array, String, Number, Boolean, Math, JSON }, { filename: 'client.js' })
  return loaded
}

function activate() {
  const definition = loadFactory()
  assert.ok(definition)
  const react = {}
  const plugin = definition.factory(name => {
    if (name === 'react') return react
    throw new Error(`unexpected require ${name}`)
  })
  const dictionaries = {}
  const registrations = []
  const disposers = []
  const locale = {
    register(ns, dicts) {
      assert.equal(dictionaries[ns], undefined)
      dictionaries[ns] = dicts
      return () => { delete dictionaries[ns] }
    },
    bind(ns) {
      return (key, params) => {
        const template = dictionaries[ns]?.zh?.[key] ?? dictionaries[ns]?.en?.[key] ?? key
        return params === undefined ? template : template.replace(/\{(\w+)\}/g, (match, name) => name in params ? String(params[name]) : match)
      }
    },
    subscribe() { return () => {} },
    getSnapshot() { return { active: 'zh', locales: [], revision: 0 } },
  }
  const ctx = {
    effect(factory) { const dispose = factory(); if (typeof dispose === 'function') disposers.push(dispose); return dispose },
    locale,
    slots: {
      inject(key, callback) { return callback() },
      register(options, component) {
        registrations.push({ options, component })
        return () => {}
      },
    },
  }
  plugin.apply(ctx)
  return { definition, plugin, dictionaries, registrations, disposers }
}

test('client bundle id, exports, and slot registrations match the package', () => {
  const { definition, plugin, registrations } = activate()
  assert.equal(definition.id, packageJson.name)
  assert.deepEqual([...plugin.inject], ['slots', 'locale'])
  assert.deepEqual(registrations.map(({ options }) => [options.name, options.id, options.order]), [
    ['sidebar.footer.action', 'dsh-archive-cleaner', 20],
    ['shell.overlay', 'dsh-archive-cleaner-dialog', 900],
    ['sidebar.workspaces.session.menu.item', 'dsh-archive-cleaner-delete', 650],
  ])
  for (const { component } of registrations) assert.equal(typeof component, 'function')
})

test('zh and en dictionaries have identical, complete key sets', () => {
  const { dictionaries, disposers } = activate()
  const dicts = dictionaries.archiveCleaner
  assert.deepEqual(Object.keys(dicts).sort(), ['en', 'zh'])
  const zh = Object.keys(dicts.zh).sort()
  const en = Object.keys(dicts.en).sort()
  assert.deepEqual(zh, en)
  for (const key of zh) {
    assert.equal(typeof dicts.zh[key], 'string')
    assert.equal(typeof dicts.en[key], 'string')
    assert.notEqual(dicts.zh[key].trim(), '', key)
    assert.notEqual(dicts.en[key].trim(), '', key)
  }
  // Every literal t('key') call resolves in both languages.
  const literals = new Set()
  for (const match of source.matchAll(/\bt\('([^']+)'/g)) literals.add(match[1])
  for (const key of literals) {
    assert.ok(Object.hasOwn(dicts.zh, key), `zh missing ${key}`)
    assert.ok(Object.hasOwn(dicts.en, key), `en missing ${key}`)
  }
  assert.ok(literals.size > 35, `expected many literal translations, saw ${literals.size}`)
  // Dynamic key families interpolated in JSX.
  for (const status of ['deleted', 'skipped', 'failed']) {
    assert.ok(Object.hasOwn(dicts.zh, `results.status.${status}`))
    assert.ok(Object.hasOwn(dicts.en, `results.status.${status}`))
  }
  for (const reason of ['session-live', 'agent-live', 'pending-session', 'write-handle-open', 'handle-open']) {
    assert.ok(Object.hasOwn(dicts.zh, `dialog.reason.${reason}`))
    assert.ok(Object.hasOwn(dicts.en, `dialog.reason.${reason}`))
  }
  for (const code of ['not-archived', 'invalid-id', 'session-live', 'agent-live', 'pending-session', 'write-handle-open', 'handle-open', 'filesystem-delete-failed', 'registry-update-failed', 'internal-error']) {
    assert.ok(Object.hasOwn(dicts.zh, `reason.${code}`), code)
    assert.ok(Object.hasOwn(dicts.en, `reason.${code}`), code)
  }
  for (const code of ['persistence-cache', 'projection-cache', 'projection-cache-file', 'query-observation-cache', 'query-search-index', 'registry-update-failed', 'renderer-notice-failed', 'request-image-cache', 'attachment-stat', 'attachment-delete']) {
    assert.ok(Object.hasOwn(dicts.zh, `warning.${code}`), code)
    assert.ok(Object.hasOwn(dicts.en, `warning.${code}`), code)
  }
  // Placeholder names agree across languages per key.
  for (const key of zh) {
    const names = text => [...text.matchAll(/\{(\w+)\}/g)].map(match => match[1]).sort()
    assert.deepEqual(names(dicts.zh[key]), names(dicts.en[key]), key)
  }
  for (const dispose of disposers) dispose()
})

test('dialog semantics, focus trap primitives, reduced motion, and theme tokens are present', () => {
  assert.match(source, /role: 'dialog'/)
  assert.match(source, /'aria-modal': 'true'/)
  assert.match(source, /'aria-labelledby': titleId/)
  assert.match(source, /role: 'progressbar'/)
  assert.match(source, /'aria-live': 'polite'/)
  assert.match(source, /event\.key === 'Escape'/)
  assert.match(source, /event\.key !== 'Tab'/)
  assert.match(source, /prefers-reduced-motion: reduce/)
  assert.match(source, /'data-ac-back': ''/)
  assert.match(source, /root\.querySelector\('\[data-ac-back\]'\)\?\.focus/)
  assert.match(source, /'aria-busy': busy \? 'true' : undefined/)
  assert.match(source, /'aria-describedby': metaId/)
  assert.match(source, /'aria-disabled': disabled \? 'true' : undefined/)
  assert.match(source, /'aria-atomic': 'true'/)
  assert.match(source, /showingConfirm && !busy \? \{ 'aria-describedby': 'dsh-ac-confirm-desc' \}/)
  assert.match(source, /dsh-ac-srOnly/)
  assert.match(source, /onChange: \(\) => \{ if \(!disabled\) store\.toggle\(item\.id\) \}/)
  assert.match(source, /isConnected/)
  assert.match(source, /error\.deleteUnknown/)
  // No hard-coded theme palette in the interface CSS: colors come from tokens
  // (two neutral rgba fallbacks exist only for optional mask/shadow tokens).
  const css = /const CSS = `([\s\S]*?)`\n/.exec(source)?.[1] ?? ''
  assert.ok(css.length > 5000)
  assert.equal(/#[0-9a-fA-F]{3,8}\b/.test(css), false)
  assert.ok((css.match(/var\(--dsw-alias-/g) ?? []).length > 50)
  assert.equal(/@import|url\(/.test(css), false)
  // Status colors used as small text are mixed toward the primary label;
  // disabled rows no longer dim their reason/meta along with the checkbox.
  assert.match(css, /--dsh-ac-danger-text: color-mix\(in srgb, var\(--dsw-alias-state-error-primary\) 74%, var\(--dsw-alias-label-primary\)\)/)
  assert.match(css, /--dsh-ac-warn-text: color-mix\(in srgb, var\(--dsw-alias-state-warn-primary\) 60%, var\(--dsw-alias-label-primary\)\)/)
  assert.match(css, /--dsh-ac-success-text: color-mix\(in srgb, var\(--dsw-alias-state-success-primary\) 70%, var\(--dsw-alias-label-primary\)\)/)
  assert.match(css, /\.dsh-ac-row\[data-disabled='true'\] \{ cursor: not-allowed; \}/)
  assert.match(css, /\.dsh-ac-row\[data-disabled='true'\] \.dsh-ac-check \{ opacity: 0\.45; \}/)
})

test('shipped client has no test hooks and loads with no network or global side effects', () => {
  for (const needle of ['evict-index', 'archive-id', 'evict-probe', 'debugEvict', 'TODO', 'console.log']) {
    assert.equal(source.includes(needle), false, needle)
  }
  const host = fs.readFileSync(path.join(root, 'index.js'), 'utf8')
  const toolEnum = /enum: \[([^\]]+)\]/.exec(host)?.[1] ?? ''
  assert.equal(toolEnum.includes('diagnostics'), false)
  assert.equal(toolEnum.includes('evict'), false)
  assert.equal(toolEnum.includes('archive-id'), false)
  const cleaner = fs.readFileSync(path.join(root, 'lib', 'cleaner.js'), 'utf8')
  assert.equal(cleaner.includes('debugEvict'), false)
  assert.equal(cleaner.includes('debugArchive'), false)
})

test('package manifest, locales, icon, and README agree with the shipped bundle', () => {
  assert.equal(packageJson.type, 'module')
  assert.equal(packageJson.engines.dsh, '^0.4.0-rc.2')
  assert.equal(packageJson.dsh.bundle.patch, './cordis.patch.yml')
  assert.equal(packageJson.dsh.client.platform, 'web')
  for (const file of ['index.js', 'client.js', 'lib/cleaner.js', 'cordis.patch.yml', 'icon.svg', 'locale/en.json', 'locale/zh.json', 'README.md']) {
    assert.equal(fs.existsSync(path.join(root, file)), true, file)
  }
  for (const locale of ['en', 'zh']) {
    const meta = JSON.parse(fs.readFileSync(path.join(root, 'locale', `${locale}.json`), 'utf8')).meta
    assert.equal(typeof meta.title, 'string')
    assert.ok(meta.title.length > 2)
    assert.ok(meta.description.length > 80)
    assert.equal(meta.detail, undefined)
  }
  const svg = fs.readFileSync(path.join(root, 'icon.svg'), 'utf8')
  assert.match(svg, /^<svg /)
  assert.match(svg, /width="36" height="36" viewBox="0 0 36 36"/)
  for (const forbidden of ['<script', '<style', '<text', '<foreignObject', '<image', 'href=', 'onload=']) {
    assert.equal(svg.includes(forbidden), false, forbidden)
  }
  assert.ok(Buffer.byteLength(svg) < 256 * 1024)
})

test('outcome classification never paints partial, skipped, unregistered, or warning results as a clean success', () => {
  const { plugin, dictionaries } = activate()
  const { outcomeOf, resultSummary, titleKeyOfOutcome, attachmentSkippedText } = plugin._internals
  const dict = dictionaries.archiveCleaner.zh
  const t = (key, params) => {
    const template = dict[key] ?? key
    return params === undefined ? template : template.replace(/\{(\w+)\}/g, (match, name) => name in params ? String(params[name]) : match)
  }

  const clean = outcomeOf({
    deletedCount: 1, failedCount: 0, skippedCount: 0, freedBytes: 2048,
    results: [{ id: 'a', status: 'deleted', freedBytes: 2048, warnings: [] }],
    attachments: { candidates: 0, warnings: [] },
  })
  assert.equal(clean.code, 'success')
  assert.equal(clean.tone, 'success')
  assert.equal(titleKeyOfOutcome(clean), 'results.title')
  assert.equal(resultSummary({ freedBytes: 2048, results: [] }, clean, t).summary, '已永久删除 1 个会话，释放 2.00 KB。')

  const registryOnly = outcomeOf({
    deletedCount: 1, failedCount: 0, skippedCount: 0, freedBytes: 0,
    results: [{ id: 'g', status: 'deleted', wasMissingOnDisk: true, freedBytes: 0, warnings: [] }],
    attachments: { candidates: 0, warnings: [] },
  })
  assert.equal(registryOnly.code, 'registry-only')
  assert.equal(registryOnly.actualDeleted, 0)
  assert.equal(registryOnly.registryOnly, 1)
  assert.equal(titleKeyOfOutcome(registryOnly), 'results.titleRegistry')
  assert.match(resultSummary({ freedBytes: 0, results: [] }, registryOnly, t).summary, /已清除 1 个残留归档登记/)
  assert.equal(resultSummary({ freedBytes: 0, results: [] }, registryOnly, t).summary.includes('永久删除'), false)

  const allSkipped = outcomeOf({
    deletedCount: 0, failedCount: 0, skippedCount: 2, freedBytes: 0,
    results: [
      { id: 'a', status: 'skipped', code: 'session-live', warnings: [] },
      { id: 'b', status: 'skipped', code: 'session-live', warnings: [] },
    ],
    attachments: { candidates: 0, warnings: [] },
  })
  assert.equal(allSkipped.code, 'none-deleted')
  assert.equal(allSkipped.tone, 'warning')
  assert.equal(titleKeyOfOutcome(allSkipped), 'results.titleNoneDeleted')
  assert.equal(resultSummary({ freedBytes: 0, results: [] }, allSkipped, t).summary, '没有会话被删除（失败 0，跳过 2）。')
  assert.equal(resultSummary({ freedBytes: 0, results: [] }, allSkipped, t).summary.includes('已永久删除'), false)

  const partialSkipped = outcomeOf({
    deletedCount: 1, failedCount: 0, skippedCount: 1, freedBytes: 500,
    results: [
      { id: 'a', status: 'deleted', warnings: [] },
      { id: 'b', status: 'skipped', code: 'session-live', warnings: [] },
    ],
    attachments: { candidates: 0, warnings: [] },
  })
  assert.equal(partialSkipped.code, 'partial-skipped')
  assert.equal(partialSkipped.tone, 'warning')
  assert.equal(titleKeyOfOutcome(partialSkipped), 'results.titlePartialSkipped')
  assert.match(resultSummary({ freedBytes: 500, results: [] }, partialSkipped, t).summary, /已删除 1 个会话；1 个未删除/)

  const partialFailed = outcomeOf({
    deletedCount: 1, failedCount: 1, skippedCount: 0, freedBytes: 300,
    results: [
      { id: 'a', status: 'deleted', warnings: [] },
      { id: 'b', status: 'failed', code: 'filesystem-delete-failed', warnings: [] },
    ],
    attachments: { candidates: 0, warnings: [] },
  })
  assert.equal(partialFailed.code, 'partial-failed')
  assert.equal(partialFailed.tone, 'warning')
  assert.equal(titleKeyOfOutcome(partialFailed), 'results.titlePartialFailed')
  const partialInfo = resultSummary({ freedBytes: 300, results: [] }, partialFailed, t)
  assert.match(partialInfo.summary, /失败 1/)
  assert.match(partialInfo.detail, /已释放 300 B/)

  // The real registry-update-failed shape: files were removed (bytes freed),
  // but no session record was actually deleted.
  const registryFailure = outcomeOf({
    ok: false, deletedCount: 0, failedCount: 1, skippedCount: 0, freedBytes: 137400,
    results: [{ id: 'b', status: 'failed', code: 'registry-update-failed', partial: true, filesRemoved: true, freedBytes: 137400, warnings: [] }],
    attachments: { candidates: 0, warnings: [] },
  })
  assert.equal(registryFailure.code, 'failed')
  assert.equal(registryFailure.tone, 'error')
  assert.equal(titleKeyOfOutcome(registryFailure), 'results.titleFailed')
  const failedInfo = resultSummary({ freedBytes: 137400, results: [] }, registryFailure, t)
  assert.equal(failedInfo.summary.includes('已永久删除'), false)
  assert.match(failedInfo.summary, /没有会话被删除/)
  assert.match(failedInfo.detail, /已释放/)
  assert.equal([failedInfo.summary, failedInfo.detail].join(' ').includes('删除完成'), false)

  const withWarnings = outcomeOf({
    deletedCount: 1, failedCount: 0, skippedCount: 0, freedBytes: 100,
    results: [{ id: 'a', status: 'deleted', warnings: [{ code: 'projection-cache-file', message: 'locked' }] }],
    attachments: { candidates: 0, warnings: [{ code: 'request-image-cache', message: 'locked' }] },
  })
  assert.equal(withWarnings.code, 'warnings')
  assert.equal(withWarnings.tone, 'warning')
  assert.equal(withWarnings.warnings, 2)
  assert.equal(JSON.stringify(withWarnings.warningCounts), JSON.stringify([['projection-cache-file', 1], ['request-image-cache', 1]]))
  assert.equal(titleKeyOfOutcome(withWarnings), 'results.titleWarnings')
  assert.equal(t('results.titleWarnings', { count: withWarnings.unfinished }).includes('2'), true)

  const attachmentSkipped = outcomeOf({
    deletedCount: 1, failedCount: 0, skippedCount: 0, freedBytes: 100,
    results: [{ id: 'a', status: 'deleted', warnings: [] }],
    attachments: { candidates: 1, skipped: true, reasonCode: 'survivor-unreadable', reasonCount: 3, reason: '3 surviving session(s) could not be read', warnings: [] },
  })
  assert.equal(attachmentSkipped.code, 'warnings')
  assert.equal(attachmentSkipped.attachmentsSkipped, true)
  assert.equal(attachmentSkipped.unfinished, 1)
  const localizedSkip = attachmentSkippedText({ skipped: true, reasonCode: 'survivor-unreadable', reasonCount: 3 }, t)
  assert.match(localizedSkip, /3 个仍保留的会话无法读取/)
  assert.equal(localizedSkip.includes('surviving'), false)
  assert.equal(attachmentSkippedText({ skipped: true, reasonCode: 'deleted-log-unreadable', reasonCount: 1 }, t).includes('被删日志无法解码'), true)
  assert.equal(attachmentSkippedText({ skipped: true, reason: 'raw backend' }, t), '附件回收已跳过：raw backend')

  const mixed = outcomeOf({
    deletedCount: 2, failedCount: 0, skippedCount: 0, freedBytes: 42,
    results: [
      { id: 'a', status: 'deleted', warnings: [] },
      { id: 'g', status: 'deleted', wasMissingOnDisk: true, warnings: [] },
    ],
    attachments: { candidates: 0, warnings: [] },
  })
  assert.equal(mixed.code, 'deleted-with-registry')
  assert.equal(mixed.actualDeleted, 1)
  assert.equal(mixed.registryOnly, 1)
  assert.match(resultSummary({ freedBytes: 42, results: [] }, mixed, t).detail, /其中 1 个仅清理了残留登记/)
})

test('manager dialog names the window, exposes backups and restore, and ships new translations', () => {
  const { dictionaries } = activate()
  const zh = dictionaries.archiveCleaner.zh
  const en = dictionaries.archiveCleaner.en
  assert.equal(zh['dialog.title.all'], '管理已归档')
  assert.equal(zh['dialog.title.one'], '管理已归档')
  assert.equal(en['dialog.title.all'], 'Manage archived')
  assert.equal(zh['dialog.backupButton'], '备份所选…')
  assert.equal(zh['dialog.restoreButton'], '恢复')
  assert.match(zh['tabs.backups'], /备份/)
  assert.match(zh['dialog.backupLocationHint'], /备份/)
  assert.match(en['dialog.backupLocationPlaceholder'], /absolute folder path/i)
  assert.match(zh['confirm.backupNote'], /校验成功后/)
  assert.match(en['confirm.backupNote'], /write is verified/)
  assert.match(zh['results.restoreNote'], /工作区列表/)
  assert.match(en['results.restoreNote'], /workspace list/)
  assert.equal(zh['dialog.deleteBackupButton'], '删除')
  assert.equal(zh['confirm.deleteBackupTitle'], '删除备份')
  assert.match(zh['confirm.deleteBackupWarning'], /无法再从它恢复/)
  assert.match(en['confirm.deleteBackupWarning'], /cannot be restored from it/)
  for (const literal of [
    "data-ac-tab': 'archived'", "data-ac-tab': 'backups'", "'data-ac-backup': ''",
    "'data-ac-restore': backup.id", "'data-ac-delete-backup': backup.id",
    "id: 'dsh-ac-backup-location'", '/archive-cleaner/backup', '/archive-cleaner/delete-backup',
    '/archive-cleaner/restore', '/archive-cleaner/settings', '/archive-cleaner/pick-directory',
  ]) {
    assert.equal(source.includes(literal), true, literal)
  }
  assert.match(source, /onChange: event => store\.setBackupDir\(event\.target\.value\)/)
  assert.match(source, /store\.askConfirm\('backup'\)/)
  assert.match(source, /store\.confirmBackup\(\)/)
  assert.match(source, /store\.restoreBackup\(backup\.id\)/)
  assert.match(source, /store\.askDeleteBackup\(backup\.id\)/)
  assert.match(source, /store\.confirmDeleteBackup\(\)/)
  assert.match(source, /store\.cancelDeleteBackup\(\)/)
  assert.equal(source.includes('dsh-archive-cleaner-luowen'), false)
  assert.match(zh['dirError.BACKUP_DIR_NOT_ABSOLUTE'], /绝对路径/)
  assert.match(en['dirError.BACKUP_DIR_INSIDE_SESSIONS'], /cannot be inside/)
  for (const literal of [
    "'aria-controls': 'dsh-ac-panel-archived'", "'aria-controls': 'dsh-ac-panel-backups'",
    "role: 'tabpanel'", "event.key !== 'ArrowLeft' && event.key !== 'ArrowRight'",
    "s.savingLocation, s.picking, s.locationNotice, s.actionError",
    "tab: 'archived'",
  ]) {
    assert.equal(source.includes(literal), true, literal)
  }
})

test('backup and restore outcomes distinguish success, backup-only, skipped, failed, and warnings', () => {
  const { plugin, dictionaries } = activate()
  const { backupOutcomeOf, titleKeyOfBackupOutcome, backupSummary, restoreOutcomeOf, titleKeyOfRestoreOutcome, restoreSummary } = plugin._internals
  const dict = dictionaries.archiveCleaner.zh
  const t = (key, params) => {
    const template = dict[key] ?? key
    return params === undefined ? template : template.replace(/\{(\w+)\}/g, (match, name) => name in params ? String(params[name]) : match)
  }

  const clean = backupOutcomeOf({
    backedUpCount: 2, backupOnlyCount: 0, failedCount: 0, skippedCount: 0, freedBytes: 2048,
    results: [{ id: 'a', status: 'backed-up', backupId: 'b1', warnings: [] }],
  })
  assert.equal(clean.code, 'success')
  assert.equal(clean.tone, 'success')
  assert.equal(titleKeyOfBackupOutcome(clean), 'results.backupTitle')
  assert.equal(backupSummary({ freedBytes: 2048 }, clean, t).summary, '已备份并移出 2 个会话，释放 2.00 KB。')

  const only = backupOutcomeOf({
    backedUpCount: 0, backupOnlyCount: 1, failedCount: 0, skippedCount: 0, freedBytes: 0,
    results: [{ id: 'a', status: 'backup-only', backupId: 'b1', code: 'session-busy', warnings: [] }],
  })
  assert.equal(only.code, 'backup-only')
  assert.equal(only.tone, 'warning')
  assert.equal(titleKeyOfBackupOutcome(only), 'results.backupOnlyTitle')
  assert.match(backupSummary({ freedBytes: 0 }, only, t).summary, /1 个备份已保存但原会话仍在/)

  const partial = backupOutcomeOf({
    backedUpCount: 1, backupOnlyCount: 0, failedCount: 0, skippedCount: 1, freedBytes: 100,
    results: [
      { id: 'a', status: 'backed-up', backupId: 'b1', warnings: [] },
      { id: 'b', status: 'skipped', code: 'session-live', warnings: [] },
    ],
  })
  assert.equal(partial.code, 'partial-skipped')
  assert.equal(partial.tone, 'warning')
  assert.equal(titleKeyOfBackupOutcome(partial), 'results.backupPartialTitle')

  const failed = backupOutcomeOf({
    backedUpCount: 0, backupOnlyCount: 0, failedCount: 1, skippedCount: 0, freedBytes: 0,
    results: [{ id: 'a', status: 'failed', code: 'backup-failed', warnings: [] }],
  })
  assert.equal(failed.code, 'failed')
  assert.equal(failed.tone, 'error')
  assert.equal(titleKeyOfBackupOutcome(failed), 'results.backupFailedTitle')

  const warn = backupOutcomeOf({
    backedUpCount: 1, backupOnlyCount: 0, failedCount: 0, skippedCount: 0, freedBytes: 10,
    results: [{ id: 'a', status: 'backed-up', backupId: 'b1', warnings: [{ code: 'attachment-scan', message: 'x' }] }],
    attachments: { skipped: false, warnings: [] },
  })
  assert.equal(warn.code, 'warnings')
  assert.equal(warn.warnings, 1)

  const restored = restoreOutcomeOf({
    restoredCount: 1, skippedCount: 0, failedCount: 0,
    results: [{ backupId: 'b1', rootId: 'a', status: 'restored', warnings: [] }],
  })
  assert.equal(restored.code, 'success')
  assert.equal(titleKeyOfRestoreOutcome(restored), 'results.restoreTitle')
  assert.equal(restoreSummary({}, restored, t).summary, '已恢复 1 个备份到工作区，可直接继续使用。')

  const corrupt = restoreOutcomeOf({
    restoredCount: 0, skippedCount: 0, failedCount: 1,
    results: [{ backupId: 'b1', status: 'failed', code: 'backup_corrupt', warnings: [] }],
  })
  assert.equal(corrupt.code, 'failed')
  assert.equal(corrupt.tone, 'error')
  assert.equal(titleKeyOfRestoreOutcome(corrupt), 'results.restoreFailedTitle')
  assert.match(restoreSummary({}, corrupt, t).summary, /没有备份被恢复/)
})
