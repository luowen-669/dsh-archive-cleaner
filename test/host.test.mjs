import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { Readable } from 'node:stream'

import { apply } from '../index.js'
import { FakeHost, sessionId } from './fake-host.mjs'

const ORIGIN = 'http://127.0.0.1:62220'

async function activated(t, prepare) {
  const host = await FakeHost.create()
  t.after(() => host.dispose())
  const routes = new Map()
  const tools = []
  const cleanups = []
  host.ctx.webServer = {
    register(spec, label) {
      assert.equal(routes.has(spec.path), false, `duplicate route ${spec.path}`)
      routes.set(spec.path, { spec, label })
      return () => { routes.delete(spec.path) }
    },
  }
  host.ctx.tools = {
    register(definition) {
      tools.push(definition)
      return () => { tools.splice(tools.indexOf(definition), 1) }
    },
  }
  host.ctx.inject = (_names, callback) => { callback(host.ctx) }
  host.ctx.effect = (callback) => { const cleanup = callback(); if (typeof cleanup === 'function') cleanups.push(cleanup); return cleanup }
  host.logger = host.ctx.logger
  if (prepare !== undefined) prepare(host)
  const previousHome = process.env.DSH_HOME
  process.env.DSH_HOME = host.root
  try {
    apply(host.ctx)
  } finally {
    if (previousHome === undefined) delete process.env.DSH_HOME
    else process.env.DSH_HOME = previousHome
  }
  return { host, routes, tools, cleanups }
}

function request({ method = 'GET', headers = {}, body, url = '/' } = {}) {
  const chunks = body === undefined ? [] : [Buffer.isBuffer(body) ? body : Buffer.from(typeof body === 'string' ? body : JSON.stringify(body))]
  const req = Readable.from(chunks)
  req.method = method
  req.url = url
  req.headers = { host: '127.0.0.1:62220', ...headers }
  return req
}

function response() {
  let finish
  const done = new Promise(resolve => { finish = resolve })
  return {
    status: 0,
    headers: {},
    body: '',
    done,
    headersSent: false,
    writeHead(status, headers = {}) {
      this.status = status
      this.headers = Object.fromEntries(Object.entries(headers).map(([key, value]) => [key.toLowerCase(), value]))
      this.headersSent = true
    },
    end(data) {
      if (data !== undefined) this.body += Buffer.isBuffer(data) ? data.toString('utf8') : String(data)
      finish()
    },
  }
}

async function invoke(routes, path, options) {
  const route = routes.get(path)
  assert.ok(route, `route ${path} registered`)
  const res = response()
  await route.spec.handler(request(options), res)
  await res.done
  let json = null
  if (res.body !== '') {
    try { json = JSON.parse(res.body) } catch { /* non-json error body */ }
  }
  return { status: res.status, headers: res.headers, json, raw: res.body }
}

test('Host apply registers eight routes, one tool, and cleans all of them up', async (t) => {
  const { routes, tools, cleanups } = await activated(t)
  assert.deepEqual([...routes.keys()].sort(), [
    '/archive-cleaner/backup',
    '/archive-cleaner/delete',
    '/archive-cleaner/delete-backup',
    '/archive-cleaner/diagnostics',
    '/archive-cleaner/pick-directory',
    '/archive-cleaner/restore',
    '/archive-cleaner/settings',
    '/archive-cleaner/state',
  ])
  assert.deepEqual([...routes.values()].map(entry => entry.label).sort(), [
    'archive-cleaner.backup',
    'archive-cleaner.delete',
    'archive-cleaner.delete-backup',
    'archive-cleaner.diagnostics',
    'archive-cleaner.pick-directory',
    'archive-cleaner.restore',
    'archive-cleaner.settings',
    'archive-cleaner.state',
  ])
  assert.equal(tools.length, 1)
  assert.equal(tools[0].name, 'archived_sessions')
  assert.deepEqual(tools[0].parameters.properties.action.enum, ['list', 'delete', 'backup', 'list_backups', 'restore', 'delete_backup'])
  assert.equal(typeof tools[0].execute, 'function')
  assert.deepEqual(tools[0].output.render({}, { ok: true, action: 'list', text: 'hello' }), [{ type: 'text', text: 'hello' }])
  for (const cleanup of cleanups) cleanup()
  assert.equal(routes.size, 0)
  assert.equal(tools.length, 0)
})

test('GET state is same-origin, read-only, and reports archive rows without local paths', async (t) => {
  const { routes, host } = await activated(t, (host) => {
    host.addSession(sessionId(1), { archived: true, title: 'Older archived' })
    host.addSession(sessionId(2), { archived: true, title: 'Busy archived', live: 'session' })
    host.addSession(sessionId(3), { title: 'Unarchived' })
  })
  const state = await invoke(routes, '/archive-cleaner/state', {
    method: 'GET',
    headers: { origin: ORIGIN, 'sec-fetch-site': 'same-origin' },
  })
  assert.equal(state.status, 200)
  assert.equal(state.headers['cache-control'], 'no-store')
  assert.equal(state.headers['x-content-type-options'], 'nosniff')
  assert.equal(state.json.ok, true)
  assert.equal(state.json.count, 2)
  assert.equal(state.json.items[0].title, 'Older archived')
  assert.equal(state.json.items[0].deletable, true)
  assert.equal(state.json.items[1].deletable, false)
  assert.equal(state.json.items[1].reason, 'session-live')
  // Session locations stay private. The queue's own backup folder is user
  // configuration and is returned so the dialog can display and edit it.
  assert.equal(state.raw.includes(host.dirs.sessions.replaceAll('\\', '\\\\')), false)
  assert.equal(state.raw.includes(host.dirs.attachments.replaceAll('\\', '\\\\')), false)
  assert.equal(state.json.settings.backupDir, path.join(host.root, 'archived-backups'))
  assert.equal(state.json.settings.defaultBackupDir, path.join(host.root, 'archived-backups'))
  assert.deepEqual(state.json.backups, [])
  assert.equal(state.json.items[0].location, undefined)

  const crossSite = await invoke(routes, '/archive-cleaner/state', {
    method: 'GET',
    headers: { origin: 'http://evil.example', 'sec-fetch-site': 'cross-site' },
  })
  assert.equal(crossSite.status, 403)
  assert.equal(crossSite.json.ok, false)
  assert.equal(crossSite.json.error, 'forbidden')

  const nullOrigin = await invoke(routes, '/archive-cleaner/state', { method: 'GET', headers: { origin: 'null', 'sec-fetch-site': 'same-origin' } })
  assert.equal(nullOrigin.status, 403)

  const mismatch = await invoke(routes, '/archive-cleaner/state', { method: 'GET', headers: { origin: 'http://127.0.0.1:9', 'sec-fetch-site': 'same-site' } })
  assert.equal(mismatch.status, 403)

  const wrongMethod = await invoke(routes, '/archive-cleaner/state', { method: 'POST', headers: { origin: ORIGIN } })
  assert.equal(wrongMethod.status, 405)
  assert.equal(wrongMethod.headers.allow, 'GET, HEAD')

  const head = await invoke(routes, '/archive-cleaner/state', { method: 'HEAD', headers: {} })
  assert.equal(head.status, 200)
  assert.equal(head.raw, '')
})

test('POST delete enforces method, protocol header, media type, body size, and shape', async (t) => {
  const { routes, host } = await activated(t, (h) => {
    h.addSession(sessionId(11), { archived: true, title: 'Still here' })
  })
  const same = { host: '127.0.0.1:62220', origin: ORIGIN, 'sec-fetch-site': 'same-origin' }
  const base = { ...same, 'x-dsh-archive-cleaner': '1', 'content-type': 'application/json' }

  const get = await invoke(routes, '/archive-cleaner/delete', { method: 'GET', headers: same })
  assert.equal(get.status, 405)
  assert.equal(get.headers.allow, 'POST')

  const noHeader = await invoke(routes, '/archive-cleaner/delete', { method: 'POST', headers: { ...same, 'content-type': 'application/json' }, body: { ids: [sessionId(11)] } })
  assert.equal(noHeader.status, 400)
  assert.equal(noHeader.json.error, 'missing-protocol-header')

  const wrongType = await invoke(routes, '/archive-cleaner/delete', { method: 'POST', headers: { ...same, 'x-dsh-archive-cleaner': '1', 'content-type': 'text/plain' }, body: '{}' })
  assert.equal(wrongType.status, 415)
  assert.equal(wrongType.json.error, 'unsupported-media-type')

  const badJson = await invoke(routes, '/archive-cleaner/delete', { method: 'POST', headers: base, body: '{not json' })
  assert.equal(badJson.status, 400)
  assert.equal(badJson.json.error, 'invalid-json')

  const empty = await invoke(routes, '/archive-cleaner/delete', { method: 'POST', headers: base, body: '' })
  assert.equal(empty.status, 400)

  const tooBig = await invoke(routes, '/archive-cleaner/delete', { method: 'POST', headers: base, body: Buffer.alloc(70 * 1024, 0x20) })
  assert.equal(tooBig.status, 413)
  assert.equal(tooBig.json.error, 'body-too-large')

  const emptyIds = await invoke(routes, '/archive-cleaner/delete', { method: 'POST', headers: base, body: { ids: [] } })
  assert.equal(emptyIds.status, 400)
  assert.equal(emptyIds.json.error, 'invalid-request')

  const both = await invoke(routes, '/archive-cleaner/delete', { method: 'POST', headers: base, body: { ids: [sessionId(11)], all: true } })
  assert.equal(both.status, 400)

  const badItem = await invoke(routes, '/archive-cleaner/delete', { method: 'POST', headers: base, body: { ids: [42] } })
  assert.equal(badItem.status, 400)

  const crossOrigin = await invoke(routes, '/archive-cleaner/delete', { method: 'POST', headers: { ...base, origin: 'http://evil.example', 'sec-fetch-site': 'cross-site' }, body: { ids: [sessionId(11)] } })
  assert.equal(crossOrigin.status, 403)

  assert.equal(host.registry.state.archivedSessionIds.length, 1)
  assert.equal(host.registry.setStateCalls, 0)
  assert.equal(fs.existsSync(host.sessions.get(sessionId(11)).dir), true)
})

test('POST delete returns the cascade report and removes the archived row', async (t) => {
  const { routes, host } = await activated(t, (h) => {
    h.addSession(sessionId(21), { archived: true, title: 'Delete through HTTP', logBytes: 444 })
    h.addSession(sessionId(22), { title: 'Survivor', logBytes: 333 })
  })
  const headers = {
    host: '127.0.0.1:62220', origin: ORIGIN, 'sec-fetch-site': 'same-origin',
    'x-dsh-archive-cleaner': '1', 'content-type': 'application/json; charset=utf-8',
  }
  const res = await invoke(routes, '/archive-cleaner/delete', { method: 'POST', headers, body: { ids: [sessionId(21)] } })
  assert.equal(res.status, 200)
  assert.equal(res.json.ok, true)
  assert.equal(res.json.deletedCount, 1)
  assert.equal(res.json.results[0].status, 'deleted')
  assert.equal(res.json.results[0].title, 'Delete through HTTP')
  assert.deepEqual(res.json.remainingArchived, [])
  assert.equal(fs.existsSync(host.sessions.get(sessionId(21)).dir), false)
  assert.equal(fs.existsSync(host.sessions.get(sessionId(22)).dir), true)
  assert.equal(res.json.results[0].attachmentRefs, undefined)

  const after = await invoke(routes, '/archive-cleaner/state', { method: 'GET', headers: {} })
  assert.equal(after.json.count, 0)
  assert.deepEqual(after.json.items, [])
})

test('diagnostics route reports service shape only', async (t) => {
  const { routes } = await activated(t, (h) => {
    h.addSession(sessionId(31), { archived: true, title: 'PRIVATE-TITLE' })
  })
  const res = await invoke(routes, '/archive-cleaner/diagnostics', { method: 'GET', headers: {} })
  assert.equal(res.status, 200)
  assert.equal(res.json.ok, true)
  assert.equal(res.json.diagnostics.version, '1.9.1')
  assert.equal(res.json.diagnostics.registry.available, true)
  assert.equal(res.raw.includes('PRIVATE-TITLE'), false)
  assert.equal(res.raw.includes(sessionId(31)), false)
  const wrong = await invoke(routes, '/archive-cleaner/diagnostics', { method: 'POST', headers: {} })
  assert.equal(wrong.status, 405)
})

test('archived_sessions tool lists, refuses bad input, and permanently deletes through the same core', async (t) => {
  const { tools, host } = await activated(t, (h) => {
    h.addSession(sessionId(41), { archived: true, title: 'Tool target', logBytes: 222 })
    h.addSession(sessionId(42), { archived: true, title: 'Tool survivor', live: 'session' })
    h.addSession(sessionId(43), { title: 'Never archived' })
  })
  const tool = tools[0]

  const listed = await tool.execute({ action: 'list' }, {})
  assert.equal(listed.ok, true)
  assert.equal(listed.action, 'list')
  assert.equal(listed.summary.count, 2)
  assert.match(listed.text, /Archived sessions: 2/)
  assert.match(listed.text, /Tool target/)
  assert.match(listed.text, /not deletable now: session-live/)
  assert.deepEqual(tool.output.render({ action: 'list' }, listed), [{ type: 'text', text: listed.text }])

  const unknown = await tool.execute({ action: 'destroy' }, {})
  assert.equal(unknown.ok, false)
  assert.match(unknown.text, /action must be/)
  const neither = await tool.execute({ action: 'delete' }, {})
  assert.equal(neither.ok, false)
  const both = await tool.execute({ action: 'delete', sessionIds: [sessionId(41)], all: true }, {})
  assert.equal(both.ok, false)
  const wrongType = await tool.execute({ action: 'delete', sessionIds: 'nope' }, {})
  assert.equal(wrongType.ok, false)
  assert.equal(host.registry.setStateCalls, 0)

  const refused = await tool.execute({ action: 'delete', sessionIds: [sessionId(43), sessionId(42)] }, {})
  assert.equal(refused.ok, true)
  assert.equal(refused.summary.deletedCount, 0)
  assert.equal(refused.summary.skippedCount, 2)
  assert.match(refused.text, /SKIPPED .*not-archived/)
  assert.match(refused.text, /SKIPPED .*session-live/)
  assert.equal(fs.existsSync(host.sessions.get(sessionId(43)).dir), true)

  const targetFileBytes = fs.statSync(host.sessions.get(sessionId(41)).file).size
  const targetCacheBytes = fs.statSync(host.cacheFile(sessionId(41))).size
  const deleted = await tool.execute({ action: 'delete', sessionIds: [sessionId(41)] }, {})
  assert.equal(deleted.ok, true)
  assert.equal(deleted.action, 'delete')
  assert.equal(deleted.summary.deletedCount, 1)
  assert.equal(deleted.summary.failedCount, 0)
  assert.equal(deleted.summary.skippedCount, 0)
  assert.equal(deleted.summary.freedBytes, targetFileBytes + targetCacheBytes)
  assert.match(deleted.text, /Deleted 1 archived session\(s\)/)
  assert.match(deleted.text, /DELETED .*Tool target/)
  assert.equal(fs.existsSync(host.sessions.get(sessionId(41)).dir), false)
  assert.deepEqual(deleted.summary.remainingArchived, [sessionId(42)])
})

test('HTTP backup location, backup, list, and restore flow uses the chosen folder', async (t) => {
  const id = sessionId(51)
  const { routes, host } = await activated(t, (h) => {
    h.addSession(id, { archived: true, title: 'Backup via HTTP', logBytes: 123 })
  })
  const same = { host: '127.0.0.1:62220', origin: ORIGIN, 'sec-fetch-site': 'same-origin' }
  const base = { ...same, 'content-type': 'application/json', 'x-dsh-archive-cleaner': '1' }

  const relative = await invoke(routes, '/archive-cleaner/settings', { method: 'POST', headers: base, body: { backupDir: 'relative-folder' } })
  assert.equal(relative.status, 400)
  assert.equal(relative.json.error, 'invalid-backup-dir')
  const inside = await invoke(routes, '/archive-cleaner/settings', { method: 'POST', headers: base, body: { backupDir: path.join(host.dirs.sessions, 'nested') } })
  assert.equal(inside.status, 400)
  const missingHeader = await invoke(routes, '/archive-cleaner/settings', { method: 'POST', headers: same, body: { backupDir: 'x' } })
  assert.equal(missingHeader.status, 400)
  assert.equal(missingHeader.json.error, 'missing-protocol-header')

  const chosen = path.join(host.root, 'my-http-backups', 'drive-d')
  const saved = await invoke(routes, '/archive-cleaner/settings', { method: 'POST', headers: base, body: { backupDir: chosen } })
  assert.equal(saved.status, 200)
  assert.equal(saved.json.ok, true)
  assert.equal(saved.json.settings.backupDir, path.resolve(chosen))
  assert.deepEqual(saved.json.backups, [])
  assert.equal(saved.json.settings.defaultBackupDir, path.join(host.root, 'archived-backups'))

  const getBackup = await invoke(routes, '/archive-cleaner/backup', { method: 'GET', headers: same })
  assert.equal(getBackup.status, 405)
  const badBackup = await invoke(routes, '/archive-cleaner/backup', { method: 'POST', headers: base, body: { ids: [] } })
  assert.equal(badBackup.status, 400)
  const badDir = await invoke(routes, '/archive-cleaner/backup', { method: 'POST', headers: base, body: { ids: [id], backupDir: 'relative' } })
  assert.equal(badDir.status, 400)
  assert.equal(badDir.json.error, 'invalid-request')

  const backed = await invoke(routes, '/archive-cleaner/backup', { method: 'POST', headers: base, body: { ids: [id], backupDir: chosen } })
  assert.equal(backed.status, 200)
  assert.equal(backed.json.ok, true)
  assert.equal(backed.json.backedUpCount, 1)
  assert.equal(backed.json.results[0].status, 'backed-up')
  assert.equal(fs.existsSync(path.join(chosen, '..', path.basename(chosen))), true)
  const backupId = backed.json.results[0].backupId
  assert.equal(fs.existsSync(path.join(backed.json.backupDir, backupId, 'manifest.json')), true)
  assert.equal(fs.existsSync(path.join(host.dirs.sessions, '--C-work--', id)), false)

  const state = await invoke(routes, '/archive-cleaner/state', {
    method: 'GET', headers: {}, url: `/archive-cleaner/state?backupDir=${encodeURIComponent(chosen)}`,
  })
  assert.equal(state.status, 200)
  assert.equal(state.json.count, 0)
  assert.equal(state.json.backups.length, 1)
  assert.equal(state.json.backups[0].id, backupId)
  assert.equal(state.json.backups[0].title, 'Backup via HTTP')
  assert.equal(state.json.settings.backupDir, path.resolve(chosen))

  const getRestore = await invoke(routes, '/archive-cleaner/restore', { method: 'GET', headers: same })
  assert.equal(getRestore.status, 405)
  const badRestore = await invoke(routes, '/archive-cleaner/restore', { method: 'POST', headers: base, body: { backupIds: [] } })
  assert.equal(badRestore.status, 400)
  const crossOrigin = await invoke(routes, '/archive-cleaner/restore', { method: 'POST', headers: { ...base, origin: 'http://evil.example', 'sec-fetch-site': 'cross-site' }, body: { backupIds: [backupId] } })
  assert.equal(crossOrigin.status, 403)

  const restored = await invoke(routes, '/archive-cleaner/restore', { method: 'POST', headers: base, body: { backupIds: [backupId], backupDir: chosen } })
  assert.equal(restored.status, 200)
  assert.equal(restored.json.ok, true)
  assert.equal(restored.json.restoredCount, 1)
  assert.equal(restored.json.results[0].status, 'restored')
  assert.deepEqual(restored.json.remainingArchived, [])
  assert.equal(fs.existsSync(path.join(host.dirs.sessions, '--C-work--', id, 'session.v4.jsonl.zstd')), true)
  assert.equal(host.registry.entities.get('ws-default').record.sessionIds.includes(id), true)

  const after = await invoke(routes, '/archive-cleaner/state', { method: 'GET', headers: {} })
  assert.equal(after.json.count, 0)
  assert.deepEqual(after.json.items, [])
  assert.equal((await host.query.listSessions()).some(record => record.header.id === id && record.persisted === true), true)

  const deleteBackupGet = await invoke(routes, '/archive-cleaner/delete-backup', { method: 'GET', headers: same })
  assert.equal(deleteBackupGet.status, 405)
  const deleteBackupBad = await invoke(routes, '/archive-cleaner/delete-backup', { method: 'POST', headers: base, body: { backupIds: [] } })
  assert.equal(deleteBackupBad.status, 400)
  const deleteBackupCross = await invoke(routes, '/archive-cleaner/delete-backup', { method: 'POST', headers: { ...base, origin: 'http://evil.example', 'sec-fetch-site': 'cross-site' }, body: { backupIds: [backupId] } })
  assert.equal(deleteBackupCross.status, 403)
  const deletedBackup = await invoke(routes, '/archive-cleaner/delete-backup', { method: 'POST', headers: base, body: { backupIds: [backupId], backupDir: chosen } })
  assert.equal(deletedBackup.status, 200)
  assert.equal(deletedBackup.json.ok, true)
  assert.equal(deletedBackup.json.deletedCount, 1)
  assert.equal(deletedBackup.json.results[0].backupId, backupId)
  assert.equal(deletedBackup.json.results[0].status, 'deleted')
  assert.equal(fs.existsSync(path.join(backed.json.backupDir, backupId)), false)
  const backupsAfter = await invoke(routes, '/archive-cleaner/state', {
    method: 'GET', headers: {}, url: `/archive-cleaner/state?backupDir=${encodeURIComponent(chosen)}`,
  })
  assert.deepEqual(backupsAfter.json.backups, [])

  const pickGet = await invoke(routes, '/archive-cleaner/pick-directory', { method: 'GET', headers: same })
  assert.equal(pickGet.status, 405)
  const pickBad = await invoke(routes, '/archive-cleaner/pick-directory', { method: 'POST', headers: base, body: { initialDir: 42 } })
  assert.equal(pickBad.status, 400)
})

test('archived_sessions tool backs up, lists backups, restores, and refuses bad backup input', async (t) => {
  const id = sessionId(61)
  const { tools, host } = await activated(t, (h) => {
    h.addSession(id, { archived: true, title: 'Tool backup', logBytes: 256 })
  })
  const tool = tools[0]
  const backupDir = path.join(host.root, 'tool-backups')

  assert.equal((await tool.execute({ action: 'backup' }, {})).ok, false)
  assert.equal((await tool.execute({ action: 'backup', sessionIds: [id], all: true }, {})).ok, false)
  assert.equal((await tool.execute({ action: 'backup', sessionIds: [id], backupDir: 'relative' }, {})).ok, false)
  assert.equal((await tool.execute({ action: 'restore', backupIds: [] }, {})).ok, false)
  assert.equal((await tool.execute({ action: 'delete_backup', backupIds: [] }, {})).ok, false)

  const backed = await tool.execute({ action: 'backup', sessionIds: [id], backupDir }, {})
  assert.equal(backed.ok, true)
  assert.equal(backed.action, 'backup')
  assert.equal(backed.summary.backedUpCount, 1)
  assert.match(backed.text, /BACKED UP .*Tool backup/)
  const backupId = backed.summary.results[0].backupId

  const listed = await tool.execute({ action: 'list_backups', backupDir }, {})
  assert.equal(listed.ok, true)
  assert.equal(listed.summary.backups.length, 1)
  assert.match(listed.text, /Backups: 1/)
  assert.match(listed.text, new RegExp(backupId))

  const restored = await tool.execute({ action: 'restore', backupIds: [backupId], backupDir }, {})
  assert.equal(restored.ok, true)
  assert.equal(restored.action, 'restore')
  assert.equal(restored.summary.restoredCount, 1)
  assert.match(restored.text, /RESTORED .*Tool backup/)
  assert.equal(host.registry.archivedSessionIds.includes(id), false)
  assert.equal(host.registry.entities.get('ws-default').record.sessionIds.includes(id), true)

  const deletedBackup = await tool.execute({ action: 'delete_backup', backupIds: [backupId], backupDir }, {})
  assert.equal(deletedBackup.ok, true)
  assert.equal(deletedBackup.action, 'delete_backup')
  assert.equal(deletedBackup.summary.deletedCount, 1)
  assert.match(deletedBackup.text, /DELETED BACKUP .*Tool backup/)
  assert.equal(fs.existsSync(path.join(backupDir, backupId)), false)
})
