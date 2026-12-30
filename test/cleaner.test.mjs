import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

import { createArchiveCleaner } from '../lib/cleaner.js'
import { FakeHost, hexOf, sessionId } from './fake-host.mjs'

async function fixture(t) {
  const host = await FakeHost.create()
  t.after(() => host.dispose())
  const cleaner = createArchiveCleaner(host.ctx, { home: host.root, logger: host.ctx.logger })
  return { host, cleaner }
}

test('listArchived returns titles, sizes, and live-session availability', async (t) => {
  const { host, cleaner } = await fixture(t)
  const ready = sessionId(1)
  const busy = sessionId(2)
  const unarchived = sessionId(3)
  host.addSession(ready, { title: 'First archived', archived: true, createdAt: 1790000001000, logBytes: 321 })
  host.addSession(busy, { title: 'Busy archived', archived: true, live: 'session', createdAt: 1790000002000 })
  host.addSession(unarchived, { title: 'Not archived' })

  const listed = await cleaner.listArchived()
  assert.equal(listed.count, 2)
  assert.deepEqual(listed.items.map(item => item.id), [ready, busy])
  assert.equal(listed.items[0].title, 'First archived')
  assert.equal(listed.items[0].status, 'ready')
  assert.equal(listed.items[0].deletable, true)
  assert.equal(listed.items[0].sizeBytes, 321)
  assert.equal(listed.items[0].updatedAt, 1790000001000)
  assert.equal(listed.items[1].status, 'busy')
  assert.equal(listed.items[1].reason, 'session-live')
  assert.equal(listed.items[1].deletable, false)
  assert.equal(listed.items.some(item => item.id === unarchived), false)
})

test('permanent deletion cascades through files, caches, registry, and orphan-only attachments', async (t) => {
  const { host, cleaner } = await fixture(t)
  const target = sessionId(16)
  const survivor = sessionId(17)
  const hexA = hexOf('orphan-a')
  const hexB = hexOf('shared-b')
  const hexC = hexOf('survivor-c')
  const bytesA = 64
  const bytesB = 80
  const bytesC = 96
  const objectA = host.touchImageObject(hexA, bytesA)
  const objectB = host.touchImageObject(hexB, bytesB)
  const objectC = host.touchImageObject(hexC, bytesC)
  const cacheOne = host.touchRequestCache('cache-one', 110, '00')
  const cacheTwo = host.touchRequestCache('cache-two', 130, 'ff')
  host.addSession(target, { title: 'Disposable', archived: true, refs: [hexA, hexB], logBytes: 500 })
  host.addSession(survivor, { title: 'Keep me', refs: [hexB, hexC], logBytes: 700 })
  host.registry.state.archivedSessionIds.push(survivor)
  // The survivor is still archived and referenced; it must remain untouched.
  const targetCacheBytes = fs.statSync(host.cacheFile(target)).size

  const result = await cleaner.deleteSessions({ ids: [target] })

  assert.equal(result.ok, true)
  assert.equal(result.deletedCount, 1)
  assert.equal(result.failedCount, 0)
  assert.equal(result.skippedCount, 0)
  assert.deepEqual(result.remainingArchived, [survivor])
  const row = result.results[0]
  assert.equal(row.id, target)
  assert.equal(row.title, 'Disposable')
  assert.equal(row.status, 'deleted')
  assert.equal(row.filesRemoved, true)
  assert.equal(row.wasMissingOnDisk, false)
  assert.equal(row.projectionCacheRemoved, true)
  assert.deepEqual(row.warnings, [])
  assert.equal('attachmentRefs' in row, false)

  // Session directories and projection documents.
  assert.equal(fs.existsSync(host.sessions.get(target).dir), false)
  assert.equal(fs.existsSync(host.sessions.get(survivor).dir), true)
  assert.equal(fs.existsSync(host.cacheFile(target)), false)
  assert.equal(fs.existsSync(host.cacheFile(survivor)), true)
  assert.equal(result.freedBytes, 500 + targetCacheBytes + bytesA + 110 + 130)

  // Persistence and query caches forget only the target.
  assert.equal(host.persistence.coldLogMemo.has(target), false)
  assert.equal(host.persistence.coldLogMemo.has(survivor), true)
  assert.equal(host.persistence.migrationPreparations.has(target), false)
  assert.equal([...host.persistence.listedHeaders.keys()].some(key => key.includes(target)), false)
  assert.equal([...host.persistence.listedHeaders.keys()].some(key => key.includes(survivor)), true)
  assert.equal(host.query._observations.cache.has(target), false)
  assert.equal(host.query._observations.cache.has(survivor), true)
  assert.deepEqual(host.query.deleted, [['persisted', target], ['live', target]])
  assert.equal(host.registry.headers.has(target), false)
  assert.equal(host.registry.sessionPaths.has(target), false)

  // Authoritative registry state and live event.
  assert.deepEqual(host.registry.state.archivedSessionIds, [survivor])
  assert.equal(host.registry.setStateCalls, 1)
  assert.equal(host.registry.enqueueCalls, 1)
  assert.equal(host.registry.entities.get('ws-default').record.sessionIds.includes(target), false)
  assert.equal(host.registry.entities.get('ws-default').record.sessionIds.includes(survivor), true)
  assert.equal(host.registry.workspaceUpdates, 1)
  assert.deepEqual(host.events.filter(event => event[0] === 'api-session/removed'), [['api-session/removed', target]])

  // Attachment GC: A only belonged to the deleted log. B is shared, C is a
  // survivor's, and both request-image cache files are derived.
  assert.equal(fs.existsSync(objectA), false)
  assert.equal(fs.existsSync(objectB), true)
  assert.equal(fs.existsSync(objectC), true)
  assert.equal(fs.existsSync(cacheOne), false)
  assert.equal(fs.existsSync(cacheTwo), false)
  assert.equal(fs.existsSync(host.dirs.requestImages), true)
  assert.deepEqual(fs.readdirSync(host.dirs.requestImages), [])
  assert.equal(result.attachments.candidates, 2)
  assert.equal(result.attachments.orphanObjects, 1)
  assert.equal(result.attachments.removedFiles, 1)
  assert.equal(result.attachments.freedBytes, bytesA + 240)
  assert.equal(result.attachments.clearedRequestImageCacheFiles, 2)
  assert.equal(result.attachments.clearedRequestImageCacheBytes, 240)
  assert.equal(result.attachments.skipped, false)
})

test('unarchived, live, writer-held, pending, and handle-held sessions are refused without side effects', async (t) => {
  const { host, cleaner } = await fixture(t)
  const alive = sessionId(31)
  const agentOnly = sessionId(32)
  const writer = sessionId(33)
  const pending = sessionId(34)
  const handle = sessionId(35)
  const plain = sessionId(36)
  host.addSession(alive, { archived: true, live: 'session' })
  host.addSession(agentOnly, { archived: true, live: 'agent' })
  host.addSession(writer, { archived: true, live: 'writer' })
  host.addSession(pending, { archived: true, live: 'pending' })
  host.addSession(handle, { archived: true, live: 'handle' })
  host.addSession(plain, { archived: false })

  const result = await cleaner.deleteSessions({ ids: [alive, agentOnly, writer, pending, handle, plain] })
  assert.equal(result.ok, true)
  assert.equal(result.deletedCount, 0)
  assert.equal(result.failedCount, 0)
  assert.equal(result.skippedCount, 6)
  assert.deepEqual(result.results.map(row => row.code), [
    'session-live', 'agent-live', 'write-handle-open', 'pending-session', 'handle-open', 'not-archived',
  ])
  for (const id of [alive, agentOnly, writer, pending, handle, plain]) {
    assert.equal(fs.existsSync(host.sessions.get(id).dir), true, id)
    assert.equal(fs.existsSync(host.cacheFile(id)), true, id)
  }
  assert.equal(host.registry.state.archivedSessionIds.length, 5)
  assert.equal(host.registry.setStateCalls, 0)
  assert.equal(host.registry.workspaceUpdates ?? 0, 0)
  assert.equal(host.events.length, 0)
  assert.equal(host.query.deleted.length, 0)
  assert.equal(result.attachments.candidates, 0)
})

test('an archived ghost with only a registry entry is cleaned and reported as already absent', async (t) => {
  const { host, cleaner } = await fixture(t)
  const ghost = sessionId(40)
  host.addSession(ghost, { title: 'Was deleted earlier', archived: true, pinned: true, cached: false })
  fs.rmSync(host.sessions.get(ghost).dir, { recursive: true, force: true })

  const listed = await cleaner.listArchived()
  assert.equal(listed.items[0].status, 'missing')
  assert.equal(listed.items[0].deletable, true)

  const result = await cleaner.deleteSessions({ ids: [ghost] })
  assert.equal(result.ok, true)
  assert.equal(result.deletedCount, 1)
  const row = result.results[0]
  assert.equal(row.status, 'deleted')
  assert.equal(row.filesRemoved, false)
  assert.equal(row.wasMissingOnDisk, true)
  assert.equal(row.freedBytes, 0)
  assert.deepEqual(result.remainingArchived, [])
  assert.equal(host.registry.state.archivedSessionIds.includes(ghost), false)
  assert.equal(host.registry.state.pinnedSessionIds.includes(ghost), false)
  assert.equal(host.registry.entities.get('ws-default').record.sessionIds.includes(ghost), false)
  assert.deepEqual(host.events, [['api-session/removed', ghost]])
})

test('all=true deletes every eligible archived session and leaves a live archived one behind', async (t) => {
  const { host, cleaner } = await fixture(t)
  const a = sessionId(51)
  const b = sessionId(52)
  const live = sessionId(53)
  const unarchived = sessionId(54)
  host.addSession(a, { archived: true, title: 'A' })
  host.addSession(b, { archived: true, title: 'B' })
  host.addSession(live, { archived: true, live: 'agent' })
  host.addSession(unarchived, { title: 'Do not touch' })

  const result = await cleaner.deleteSessions({ all: true })
  assert.equal(result.ok, true)
  assert.equal(result.deletedCount, 2)
  assert.equal(result.skippedCount, 1)
  assert.equal(result.failedCount, 0)
  assert.deepEqual(result.remainingArchived, [live])
  assert.equal(fs.existsSync(host.sessions.get(a).dir), false)
  assert.equal(fs.existsSync(host.sessions.get(b).dir), false)
  assert.equal(fs.existsSync(host.sessions.get(live).dir), true)
  assert.equal(fs.existsSync(host.sessions.get(unarchived).dir), true)
  assert.deepEqual(result.results.map(row => [row.id, row.status, row.code]), [
    [a, 'deleted', undefined],
    [b, 'deleted', undefined],
    [live, 'skipped', 'agent-live'],
  ])
})

test('orphan attachment reclamation is abandoned when a surviving session cannot be read', async (t) => {
  const { host, cleaner } = await fixture(t)
  const target = sessionId(61)
  const unreadable = sessionId(62)
  const hex = hexOf('maybe-shared')
  const object = host.touchImageObject(hex, 77)
  const cache = host.touchRequestCache('stay', 55, 'aa')
  host.addSession(target, { archived: true, refs: [hex] })
  host.addSession(unreadable, { refs: [hex], unreadable: true })
  const targetFileBytes = fs.statSync(host.sessions.get(target).file).size
  const projectionBytes = fs.statSync(host.cacheFile(target)).size

  const result = await cleaner.deleteSessions({ ids: [target] })
  assert.equal(result.ok, true)
  assert.equal(result.deletedCount, 1)
  assert.equal(fs.existsSync(object), true)
  assert.equal(fs.existsSync(cache), true)
  assert.equal(result.attachments.skipped, true)
  assert.match(result.attachments.reason, /could not be read/)
  assert.equal(result.attachments.removedFiles, 0)
  assert.equal(result.freedBytes, targetFileBytes + projectionBytes)
})

test('a corrupt log is still deletable, reports attachment scanning skipped, and updates the registry', async (t) => {
  const { host, cleaner } = await fixture(t)
  const target = sessionId(71)
  host.addSession(target, { archived: true, corrupt: true, unreadable: true, title: undefined })

  const listed = await cleaner.listArchived()
  assert.equal(listed.items[0].status, 'unreadable')
  assert.equal(listed.items[0].deletable, true)
  assert.match(listed.items[0].statError, /simulated corrupt header/)

  const result = await cleaner.deleteSessions({ ids: [target] })
  assert.equal(result.ok, true)
  assert.equal(result.deletedCount, 1)
  assert.equal(fs.existsSync(host.sessions.get(target).dir), false)
  assert.equal(result.attachments.skipped, true)
  assert.match(result.attachments.reason, /could not be decoded/)
  assert.equal(result.results[0].status, 'deleted')
  assert.equal(result.results[0].title, undefined)
  assert.deepEqual(result.remainingArchived, [])
  assert.equal(host.registry.entities.get('ws-default').record.sessionIds.includes(target), false)
})

test('file attachments remove canonical object, alias, and empty directories when orphaned', async (t) => {
  const { host, cleaner } = await fixture(t)
  const target = sessionId(81)
  const hex = hexOf('report.txt')
  const { object, alias } = host.touchFileObject(hex, 'report.txt', 123)
  host.addSession(target, {
    archived: true,
    refs: [{ type: 'file', attachmentId: `sha256:${hex}`, name: 'report.txt', bytes: 123 }],
  })

  const result = await cleaner.deleteSessions({ ids: [target] })
  assert.equal(result.ok, true)
  assert.equal(fs.existsSync(object), false)
  assert.equal(fs.existsSync(alias), false)
  assert.equal(fs.existsSync(path.dirname(alias)), false)
  assert.equal(result.attachments.removedFiles, 2)
  assert.equal(result.attachments.freedBytes, 246)
  assert.equal(result.attachments.clearedRequestImageCacheFiles, 0)
})

test('malformed ids never escape the persistence root and invalid requests are rejected', async (t) => {
  const { host, cleaner } = await fixture(t)
  const escapeName = 'session-00000000-0000-4000-8000-0000000000ff'
  const outside = path.join(host.root, 'escape-target')
  fs.mkdirSync(outside, { recursive: true })
  fs.writeFileSync(path.join(outside, 'keep.txt'), 'keep')
  // A traversal-shaped id is syntactically invalid and gets skipped, never joined into a path.
  const result = await cleaner.deleteSessions({ ids: ['../../escape-target', `${escapeName}/../..`] })
  assert.equal(result.ok, true)
  assert.equal(result.skippedCount, 2)
  assert.deepEqual(result.results.map(row => row.code), ['invalid-id', 'invalid-id'])
  assert.equal(fs.existsSync(path.join(outside, 'keep.txt')), true)
  assert.equal(host.registry.setStateCalls, 0)

  await assert.rejects(() => cleaner.deleteSessions({ ids: [] }), error => error.code === 'INVALID_REQUEST')
  await assert.rejects(() => cleaner.deleteSessions({ ids: [], all: true }), error => error.code === 'INVALID_REQUEST')
  await assert.rejects(() => cleaner.deleteSessions({ ids: ['x', 42] }), error => error.code === 'INVALID_REQUEST')
  await assert.rejects(() => cleaner.deleteSessions({}), error => error.code === 'INVALID_REQUEST')
})

test('operations serialize so a second delete observes the first result', async (t) => {
  const { host, cleaner } = await fixture(t)
  const id = sessionId(91)
  host.addSession(id, { archived: true, title: 'Once' })
  const [first, second] = await Promise.all([
    cleaner.deleteSessions({ ids: [id] }),
    cleaner.deleteSessions({ ids: [id] }),
  ])
  assert.equal(first.deletedCount, 1)
  assert.equal(second.deletedCount, 0)
  assert.equal(second.skippedCount, 1)
  assert.equal(second.results[0].code, 'not-archived')
  assert.equal(host.registry.setStateCalls, 1)
  assert.equal(host.events.length, 1)
})

test('diagnostics exposes only service shape, never session content', async (t) => {
  const { host, cleaner } = await fixture(t)
  host.addSession(sessionId(100), { archived: true, title: 'SECRET-TITLE' })
  const diag = cleaner.diagnostics()
  assert.equal(diag.registry.available, true)
  assert.equal(diag.registry.hasState, true)
  assert.equal(diag.registry.hasSetState, true)
  assert.equal(diag.persistence.available, true)
  assert.equal(diag.persistence.hasColdLogMemo, true)
  assert.equal(diag.projectionCache.hasTable, true)
  assert.equal(diag.query.hasObservationCache, true)
  assert.equal(diag.query.hasSqlite, true)
  assert.equal(JSON.stringify(diag).includes('SECRET-TITLE'), false)
  assert.equal(JSON.stringify(diag).includes(sessionId(100)), false)
})

test('an idle archived resident Agent is released through its tracked handle before deletion', async (t) => {
  const host = await FakeHost.create()
  t.after(() => host.dispose())
  const agents = new Map()
  const state = { disposed: 0 }
  const makeHandle = (id) => {
    const agent = { id, status: 'idle' }
    let disposed = false
    const handle = {
      agent,
      async dispose() {
        if (disposed) return
        disposed = true
        state.disposed += 1
        agents.delete(id)
        host.sessionsLive.delete(id)
        host.events.push(['agent/disposed', { agent }])
      },
    }
    agents.set(id, agent)
    return handle
  }
  const originalCreate = async (options) => makeHandle(options.id)
  const originalResume = async (options) => makeHandle(options.resumeSessionId)
  host.ctx.agents = {
    get: id => agents.get(id),
    list: () => [...agents.values()],
    create: originalCreate,
    resume: originalResume,
    createFromData: async () => { throw new Error('not used') },
  }
  const cleaner = createArchiveCleaner(host.ctx, { home: host.root, logger: host.ctx.logger })
  t.after(() => cleaner.dispose())
  assert.equal(cleaner.diagnostics().handleTracking.installed, true)
  assert.equal(cleaner.diagnostics().handleTracking.registryMethodsWrapped, 3)
  assert.notEqual(host.ctx.agents.create, originalCreate)

  const id = sessionId(111)
  await host.ctx.agents.create({ id })
  host.addSession(id, { archived: true, title: 'Resident idle', live: 'session' })
  assert.equal(cleaner.diagnostics().handleTracking.trackedHandles, 1)
  const listed = await cleaner.listArchived()
  assert.equal(listed.items[0].status, 'idle-resident')
  assert.equal(listed.items[0].deletable, true)
  assert.equal(listed.items[0].needsEviction, true)
  assert.equal(listed.items[0].reason, undefined)

  const result = await cleaner.deleteSessions({ ids: [id] })
  assert.equal(result.deletedCount, 1)
  assert.equal(result.results[0].status, 'deleted')
  assert.equal(result.results[0].releasedResident, true)
  assert.equal(state.disposed, 1)
  assert.equal(agents.has(id), false)
  assert.equal(host.sessionsLive.has(id), false)
  assert.equal(fs.existsSync(host.sessions.get(id).dir), false)
  assert.equal(host.events.some(event => event[0] === 'agent/disposed' && event[1].agent.id === id), true)
  assert.equal(host.events.some(event => event[0] === 'api-session/removed' && event[1] === id), true)
})

test('running Agents and idle Agents created before tracking are refused', async (t) => {
  const host = await FakeHost.create()
  t.after(() => host.dispose())
  const agents = new Map()
  let disposalCalls = 0
  const originalResume = async (options) => {
    const agent = { id: options.resumeSessionId, status: 'running' }
    agents.set(agent.id, agent)
    return { agent, async dispose() { disposalCalls += 1; agents.delete(agent.id) } }
  }
  host.ctx.agents = {
    get: id => agents.get(id),
    list: () => [...agents.values()],
    create: async () => { throw new Error('not used') },
    resume: originalResume,
    createFromData: async () => { throw new Error('not used') },
  }
  const cleaner = createArchiveCleaner(host.ctx, { home: host.root, logger: host.ctx.logger })
  t.after(() => cleaner.dispose())
  const running = sessionId(121)
  await host.ctx.agents.resume({ resumeSessionId: running })
  host.addSession(running, { archived: true, title: 'Busy', live: 'session' })

  const legacy = sessionId(122)
  // Resident before the plugin: no tracked handle exists for this idle Agent.
  agents.set(legacy, { id: legacy, status: 'idle' })
  host.addSession(legacy, { archived: true, title: 'Legacy idle', live: 'session' })

  const listed = await cleaner.listArchived()
  assert.deepEqual(listed.items.map(item => [item.status, item.deletable, item.reason]), [
    ['busy', false, 'session-live'],
    ['busy', false, 'session-live'],
  ])
  const result = await cleaner.deleteSessions({ ids: [running, legacy] })
  assert.equal(result.skippedCount, 2)
  assert.deepEqual(result.results.map(row => row.code), ['session-live', 'session-live'])
  assert.equal(disposalCalls, 0)
  assert.equal(agents.size, 2)
  assert.equal(fs.existsSync(host.sessions.get(running).dir), true)
  assert.equal(fs.existsSync(host.sessions.get(legacy).dir), true)
  assert.deepEqual(result.remainingArchived, [running, legacy])

  cleaner.dispose()
  assert.equal(host.ctx.agents.resume, originalResume)
  // The handle of the still-registered running Agent survives dispose so a
  // reloaded instance on the same registry can release it.
  assert.equal(cleaner.diagnostics().handleTracking.trackedHandles, 1)
})
