import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'

import { createArchiveCleaner } from '../lib/cleaner.js'
import { FakeHost, hexOf, sessionId } from './fake-host.mjs'

async function fixture(t) {
  const host = await FakeHost.create({ official: true })
  t.after(() => host.dispose())
  const cleaner = createArchiveCleaner(host.ctx, { home: host.root, logger: host.ctx.logger })
  return { host, cleaner }
}

test('DSH 0.4: delete delegates to workspaceRegistry.deleteSession and reclaims descendant-only attachments', async (t) => {
  const { host, cleaner } = await fixture(t)
  const root = sessionId(1)
  const child = sessionId(2)
  const survivor = sessionId(3)
  const rootHex = hexOf('official-root')
  const childHex = hexOf('official-child')
  const sharedHex = hexOf('official-shared')
  const survivorHex = hexOf('official-survivor')
  for (const [hex, bytes] of [[rootHex, 64], [childHex, 72], [sharedHex, 80], [survivorHex, 88]]) host.touchImageObject(hex, bytes)
  const cache = host.touchRequestCache('official-cache', 96, 'aa')
  host.addSession(root, { title: 'Archived root', archived: true, refs: [rootHex, sharedHex], logBytes: 400 })
  host.addSession(child, { title: 'Subagent child', parent: root, refs: [childHex, sharedHex], logBytes: 200 })
  host.addSession(survivor, { title: 'Survivor', archived: true, refs: [sharedHex, survivorHex], logBytes: 300 })
  const rootDir = host.sessions.get(root).dir
  const survivorDir = host.sessions.get(survivor).dir

  const result = await cleaner.deleteSessions({ ids: [root] })

  assert.equal(result.ok, true)
  assert.equal(result.deletedCount, 1)
  assert.deepEqual(host.registry.deleteSessionCalls, [root])
  assert.deepEqual(host.registry.stopRequests, [[root, child]])
  assert.deepEqual(result.remainingArchived, [survivor])
  assert.equal(result.results[0].status, 'deleted')
  assert.equal(result.results[0].title, 'Archived root')
  assert.equal(fs.existsSync(rootDir), false)
  assert.equal(fs.existsSync(survivorDir), true)
  assert.equal(host.sessions.has(child), false)
  assert.equal(host.sessions.has(survivor), true)
  const removed = new Set(result.results[0].warnings.map(w => w.code))
  assert.equal(removed.has('delete-failed'), false)
  assert.equal(result.attachments.skipped, false)
  assert.equal(result.attachments.orphanObjects, 2)
  assert.equal(fs.existsSync(host.cacheFile(root)), false)
  assert.equal(fs.existsSync(host.cacheFile(child)), false)
  assert.equal(fs.existsSync(cache), false)
  assert.equal(host.events.some(([name]) => name === 'workspace/session-deleted'), true)
  const removedNotices = host.events.filter(([name]) => name === 'api-session/removed').map(([, id]) => id).sort()
  assert.deepEqual(removedNotices, [root, child].sort())
  assert.equal(removedNotices.includes(survivor), false)
})

test('DSH 0.4: a controller-owned resident Agent is released before the Host takes the write lock', async (t) => {
  const { host, cleaner } = await fixture(t)
  const id = sessionId(10)
  host.addSession(id, { title: '问候', archived: true, logBytes: 128 })
  // The Web controller resumes the open Session and discards the returned handle.
  await host.ctx.agents.resume({ resumeSessionId: id })

  const listed = await cleaner.listArchived()
  assert.equal(listed.items[0].deletable, true)
  assert.equal(listed.items[0].reason, undefined)

  const result = await cleaner.deleteSessions({ ids: [id] })
  assert.equal(result.deletedCount, 1)
  assert.equal(result.results[0].status, 'deleted')
  assert.equal(result.results[0].releasedResident, true)
  assert.deepEqual(host.ctx.agents.disposeCalls, [id])
  assert.equal(host.agentsLive.has(id), false)
  assert.equal(host.registry.deleteSessionCalls.length, 1)
  const disposedAt = host.events.findIndex(([name]) => name === 'agent/disposed')
  const deletedAt = host.events.findIndex(([name]) => name === 'workspace/session-deleted')
  assert.equal(disposedAt !== -1 && disposedAt < deletedAt, true)
})

test('DSH 0.4: a running Agent with a tracked handle is cancelled and released before deletion', async (t) => {
  const { host, cleaner } = await fixture(t)
  const id = sessionId(18)
  host.addSession(id, { title: 'Running archived', archived: true })
  await host.ctx.agents.resume({ resumeSessionId: id })
  host.ctx.agents.get(id).status = 'running'

  const listed = await cleaner.listArchived()
  assert.equal(listed.items[0].deletable, true)
  const result = await cleaner.deleteSessions({ ids: [id] })
  assert.equal(result.deletedCount, 1)
  assert.equal(result.results[0].releasedResident, true)
  assert.deepEqual(host.ctx.agents.disposeCalls, [id])
  assert.equal(host.sessions.has(id), false)
})

test('DSH 0.4: a live holder without a tracked handle is reported not deletable and skipped', async (t) => {
  const { host, cleaner } = await fixture(t)
  const id = sessionId(19)
  host.addSession(id, { title: 'Owned elsewhere', archived: true, live: 'agent' })

  const listed = await cleaner.listArchived()
  assert.equal(listed.items[0].deletable, false)
  assert.equal(listed.items[0].reason, 'session-live')
  const result = await cleaner.deleteSessions({ ids: [id] })
  assert.equal(result.skippedCount, 1)
  assert.equal(result.results[0].code, 'session-live')
  assert.deepEqual(host.registry.deleteSessionCalls, [])
  assert.equal(host.sessions.has(id), true)
})

test('DSH 0.4: a reloaded plugin instance still releases resident Agents from the shared handle map', async (t) => {
  const host = await FakeHost.create({ official: true })
  t.after(() => host.dispose())
  const id = sessionId(21)
  host.addSession(id, { title: '问候', archived: true })
  const first = createArchiveCleaner(host.ctx, { home: host.root, logger: host.ctx.logger })
  await host.ctx.agents.resume({ resumeSessionId: id })
  first.dispose()

  const second = createArchiveCleaner(host.ctx, { home: host.root, logger: host.ctx.logger })
  t.after(() => second.dispose())
  assert.equal(second.diagnostics().handleTracking.trackedHandles, 1)
  const result = await second.deleteSessions({ ids: [id] })
  assert.equal(result.deletedCount, 1)
  assert.equal(result.results[0].releasedResident, true)
  assert.deepEqual(host.ctx.agents.disposeCalls, [id])
  assert.equal(host.sessions.has(id), false)
})

test('DSH 0.4: the Session executing the request is refused before the Host is called', async (t) => {
  const { host, cleaner } = await fixture(t)
  const id = sessionId(11)
  host.addSession(id, { title: 'Self', archived: true })
  const previous = process.env.DSH_SESSION_ID
  process.env.DSH_SESSION_ID = id
  t.after(() => {
    if (previous === undefined) delete process.env.DSH_SESSION_ID
    else process.env.DSH_SESSION_ID = previous
  })

  const listed = await cleaner.listArchived()
  assert.equal(listed.items[0].deletable, false)
  assert.equal(listed.items[0].reason, 'session-live')
  const result = await cleaner.deleteSessions({ ids: [id] })
  assert.equal(result.skippedCount, 1)
  assert.equal(result.results[0].code, 'session-live')
  assert.deepEqual(host.registry.deleteSessionCalls, [])
  assert.equal(host.sessions.has(id), true)
})

test('DSH 0.4: a release timeout is reported as skipped/busy and leaves the log intact', async (t) => {
  const { host, cleaner } = await fixture(t)
  const id = sessionId(12)
  host.addSession(id, { title: 'Busy', archived: true })
  host.deleteError = Object.assign(new Error('release timed out'), { name: 'WorkspaceSessionReleaseTimeoutError' })

  const result = await cleaner.deleteSessions({ ids: [id] })
  assert.equal(result.ok, true)
  assert.equal(result.failedCount, 0)
  assert.equal(result.skippedCount, 1)
  assert.equal(result.results[0].status, 'skipped')
  assert.equal(result.results[0].code, 'session-busy')
  assert.equal(host.sessions.has(id), true)
  assert.deepEqual(result.remainingArchived, [id])
})

test('DSH 0.4: a corrupt archived log is still deleted by the Host and attachment reclamation is skipped', async (t) => {
  const { host, cleaner } = await fixture(t)
  const id = sessionId(13)
  const survivor = sessionId(14)
  const hex = hexOf('corrupt-official')
  host.touchImageObject(hex, 64)
  host.addSession(id, { title: 'Corrupt', archived: true, corrupt: true, unreadable: true, refs: [hex] })
  host.addSession(survivor, { title: 'Keep', refs: [] })

  const result = await cleaner.deleteSessions({ ids: [id] })
  assert.equal(result.deletedCount, 1)
  assert.equal(result.results[0].status, 'deleted')
  assert.equal(result.attachments.skipped, true)
  assert.equal(result.attachments.reasonCode, 'deleted-log-unreadable')
})

test('DSH 0.4: all=true deletes only the archived roots and leaves unarchived sessions alone', async (t) => {
  const { host, cleaner } = await fixture(t)
  const a = sessionId(15)
  const b = sessionId(16)
  const plain = sessionId(17)
  host.addSession(a, { archived: true })
  host.addSession(b, { archived: true })
  host.addSession(plain, {})

  const result = await cleaner.deleteSessions({ all: true })
  assert.equal(result.deletedCount, 2)
  assert.deepEqual(host.registry.deleteSessionCalls.sort(), [a, b].sort())
  assert.equal(host.sessions.has(plain), true)
  assert.deepEqual(result.remainingArchived, [])
})
