import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'

import { createArchiveCleaner } from '../lib/cleaner.js'
import { BACKUP_FORMAT, directorySize } from '../lib/backup.js'
import { FakeHost, hexOf, sessionId } from './fake-host.mjs'

async function fixture(t) {
  const host = await FakeHost.create({ official: true })
  t.after(() => host.dispose())
  const cleaner = createArchiveCleaner(host.ctx, { home: host.root, logger: host.ctx.logger })
  t.after(() => cleaner.dispose())
  return { host, cleaner }
}

test('backup writes verified logs, descendants, attachments and workspace order, then restores them into the archive list', async (t) => {
  const { host, cleaner } = await fixture(t)
  const root = sessionId(101)
  const child = sessionId(102)
  const survivor = sessionId(103)
  const rootHex = hexOf('backup-root-only')
  const childHex = hexOf('backup-child-only')
  const sharedHex = hexOf('backup-shared')
  const survivorHex = hexOf('backup-survivor')
  const fileHex = hexOf('backup-file')
  const fileObject = host.touchFileObject(fileHex, 'report.txt', 70)
  const rootObject = host.touchImageObject(rootHex, 64)
  const childObject = host.touchImageObject(childHex, 72)
  const sharedObject = host.touchImageObject(sharedHex, 80)
  const survivorObject = host.touchImageObject(survivorHex, 88)
  host.addSession(root, {
    title: 'Backup root', archived: true, logBytes: 400,
    refs: [rootHex, sharedHex, { attachmentId: `sha256:${fileHex}`, name: 'report.txt' }],
  })
  host.addSession(child, { title: 'Subagent child', parent: root, refs: [childHex, sharedHex], logBytes: 200 })
  host.addSession(survivor, { title: 'Survivor', archived: true, refs: [sharedHex, survivorHex], logBytes: 300 })
  const rootFile = host.sessions.get(root).file
  const childFile = host.sessions.get(child).file
  const rootBytes = fs.readFileSync(rootFile)
  const childBytes = fs.readFileSync(childFile)
  const backupDir = path.join(host.root, 'custom-backups', 'nested')

  const result = await cleaner.backupSessions({ ids: [root], backupDir })
  assert.equal(result.ok, true)
  assert.equal(result.backedUpCount, 1)
  assert.equal(result.backupOnlyCount, 0)
  assert.equal(result.failedCount, 0)
  assert.equal(result.skippedCount, 0)
  assert.equal(result.backupDir, path.resolve(backupDir))
  assert.deepEqual(result.remainingArchived, [survivor])
  const row = result.results[0]
  assert.equal(row.status, 'backed-up')
  assert.equal(row.deleted, true)
  assert.equal(row.title, 'Backup root')
  assert.match(row.backupId, /^[0-9A-Za-z._-]+$/)
  assert.equal(fs.existsSync(path.join(row.backupPath, 'manifest.json')), true)
  assert.equal(fs.existsSync(path.join(row.backupPath, 'sessions', root)), true)
  assert.equal(fs.existsSync(path.join(row.backupPath, 'sessions', child)), true)
  assert.equal(fs.existsSync(path.join(row.backupPath, 'attachments', 'objects', rootHex.slice(0, 2), rootHex)), true)
  assert.equal(fs.existsSync(path.join(row.backupPath, 'attachments', 'files', fileHex.slice(0, 2), fileHex, 'report.txt')), true)
  const manifest = JSON.parse(fs.readFileSync(path.join(row.backupPath, 'manifest.json'), 'utf8'))
  assert.equal(manifest.format, BACKUP_FORMAT)
  assert.equal(manifest.rootId, root)
  assert.deepEqual(manifest.members.map(member => member.id), [root, child])
  assert.equal(manifest.workspace.id, 'ws-default')
  assert.deepEqual(manifest.workspace.sessionIds, [root, child, survivor])
  assert.equal(manifest.attachmentsComplete, true)
  assert.equal(manifest.attachments.length, 5)
  assert.equal(manifest.totalBytes, manifest.sessionBytes + manifest.attachmentBytes)

  // The original archived root and its exclusive data are gone; the survivor is untouched.
  assert.equal(fs.existsSync(path.join(host.dirs.sessions, '--C-work--', root)), false)
  assert.equal(fs.existsSync(path.join(host.dirs.sessions, '--C-work--', child)), false)
  assert.equal(fs.existsSync(survivorObject), true)
  assert.equal(fs.existsSync(rootObject), false)
  assert.equal(fs.existsSync(childObject), false)
  assert.equal(fs.existsSync(fileObject.object), false)
  assert.equal(fs.existsSync(sharedObject), true)

  const listed = await cleaner.listBackups(backupDir)
  assert.equal(listed.backups.length, 1)
  assert.equal(listed.backups[0].id, row.backupId)
  assert.equal(listed.backups[0].title, 'Backup root')
  assert.equal(listed.backups[0].sessionCount, 2)
  assert.equal(listed.backups[0].totalBytes, undefined)
  assert.equal(listed.backups[0].sizeBytes, manifest.totalBytes)

  // Even if a stale archive entry names the restored root, restore must clear
  // it so the session returns to the normal usable workspace list.
  host.registry.state.archivedSessionIds.push(root)
  const restored = await cleaner.restoreBackups({ backupIds: [row.backupId], backupDir })
  assert.equal(restored.ok, true)
  assert.equal(restored.restoredCount, 1)
  assert.equal(restored.failedCount, 0)
  assert.deepEqual(restored.remainingArchived, [survivor])
  assert.equal(restored.results[0].status, 'restored')
  assert.equal(restored.results[0].title, 'Backup root')
  assert.deepEqual(restored.results[0].restoredMembers.sort(), [root, child].sort())
  assert.deepEqual(fs.readFileSync(path.join(host.dirs.sessions, '--C-work--', root, 'session.v4.jsonl.zstd')), rootBytes)
  assert.deepEqual(fs.readFileSync(path.join(host.dirs.sessions, '--C-work--', child, 'session.v4.jsonl.zstd')), childBytes)
  assert.equal(fs.existsSync(rootObject), true)
  assert.equal(fs.existsSync(childObject), true)
  assert.equal(fs.existsSync(fileObject.object), true)
  assert.equal(fs.existsSync(fileObject.alias), true)
  assert.equal(fs.existsSync(sharedObject), true)
  assert.deepEqual(host.registry.entities.get('ws-default').record.sessionIds, [root, child, survivor])
  assert.equal(host.registry.archivedSessionIds.includes(root), false)
  assert.equal(host.registry.unarchiveCalls >= 1, true)
  assert.equal(host.events.some(([name, payload]) => name === 'api-session/added' && payload?.sessionId === root), true)
  assert.equal((await host.query.listSessions()).some(record => record.header.id === root && record.persisted === true), true)

  const archiveAfter = await cleaner.listArchived()
  assert.equal(archiveAfter.items.some(item => item.id === root), false)

  // A second restore never overwrites the now-existing session.
  const again = await cleaner.restoreBackups({ backupIds: [row.backupId], backupDir })
  assert.equal(again.ok, true)
  assert.equal(again.restoredCount, 0)
  assert.equal(again.skippedCount, 1)
  assert.equal(again.results[0].code, 'already-exists')
})

test('backup location is validated, user-selectable, and persisted in DSH settings', async (t) => {
  const { host, cleaner } = await fixture(t)
  const settings = await cleaner.getSettings()
  assert.equal(settings.backupDir, path.join(host.root, 'archived-backups'))
  assert.equal(settings.defaultBackupDir, path.join(host.root, 'archived-backups'))
  assert.throws(() => cleaner.validateBackupDir('relative/folder'), error => error.code === 'BACKUP_DIR_NOT_ABSOLUTE')
  assert.throws(() => cleaner.validateBackupDir(path.join(host.dirs.sessions, 'inside')), error => error.code === 'BACKUP_DIR_INSIDE_SESSIONS')
  assert.throws(() => cleaner.validateBackupDir(path.join(host.dirs.attachments, 'inside')), error => error.code === 'BACKUP_DIR_INSIDE_ATTACHMENTS')
  assert.throws(() => cleaner.validateBackupDir(path.parse(host.root).root), error => error.code === 'BACKUP_DIR_ROOT')
  assert.throws(() => cleaner.validateBackupDir('   '), error => error.code === 'BACKUP_DIR_REQUIRED')

  const chosen = path.join(host.root, 'chosen', 'deep', 'folder')
  const saved = await cleaner.saveBackupDir(`"${chosen}"`)
  assert.equal(saved, path.resolve(chosen))
  assert.equal((await cleaner.getSettings()).backupDir, path.resolve(chosen))
  assert.equal(fs.existsSync(path.join(host.root, 'archive-manager', 'settings.json')), true)
  const listed = await cleaner.listBackups()
  assert.equal(listed.backupDir, path.resolve(chosen))
  assert.deepEqual(listed.backups, [])
})

test('restore refuses a tampered backup before restoring any files', async (t) => {
  const { host, cleaner } = await fixture(t)
  const id = sessionId(111)
  host.addSession(id, { title: 'Tamper target', archived: true })
  const backupDir = path.join(host.root, 'tamper-backups')
  const created = await cleaner.backupSessions({ ids: [id], backupDir })
  assert.equal(created.ok, true)
  const row = created.results[0]
  const packageLog = path.join(row.backupPath, 'sessions', id, '0', 'session.v4.jsonl.zstd')
  fs.writeFileSync(packageLog, Buffer.from('corrupted bytes'))
  const originalDir = path.join(host.dirs.sessions, '--C-work--', id)
  assert.equal(fs.existsSync(originalDir), false)

  const restored = await cleaner.restoreBackups({ backupIds: [row.backupId], backupDir })
  assert.equal(restored.ok, false)
  assert.equal(restored.failedCount, 1)
  assert.equal(restored.results[0].status, 'failed')
  assert.equal(restored.results[0].code, 'backup_corrupt')
  assert.equal(fs.existsSync(originalDir), false)
  assert.equal(host.registry.archivedSessionIds.includes(id), false)
})

test('backup skips live archived sessions without removing files or creating a package', async (t) => {
  const { host, cleaner } = await fixture(t)
  const live = sessionId(121)
  host.addSession(live, { title: 'Live archived', archived: true, live: 'session' })
  const backupDir = path.join(host.root, 'live-backups')
  const result = await cleaner.backupSessions({ ids: [live], backupDir })
  assert.equal(result.ok, true)
  assert.equal(result.skippedCount, 1)
  assert.equal(result.backedUpCount, 0)
  assert.equal(result.results[0].status, 'skipped')
  assert.equal(result.results[0].code, 'session-live')
  assert.equal(fs.existsSync(host.sessions.get(live).dir), true)
  assert.equal(host.registry.archivedSessionIds.includes(live), true)
  const listed = await cleaner.listBackups(backupDir)
  assert.deepEqual(listed.backups, [])
})

test('backup packages can be deleted from the chosen folder without touching other backups or non-backup folders', async (t) => {
  const { host, cleaner } = await fixture(t)
  const first = sessionId(131)
  const second = sessionId(132)
  host.addSession(first, { title: 'Delete backup one', archived: true, logBytes: 180 })
  host.addSession(second, { title: 'Keep backup two', archived: true, logBytes: 220 })
  const backupDir = path.join(host.root, 'deletable-backups')
  const firstResult = await cleaner.backupSessions({ ids: [first], backupDir })
  const secondResult = await cleaner.backupSessions({ ids: [second], backupDir })
  assert.equal(firstResult.ok, true)
  assert.equal(secondResult.ok, true)
  const firstId = firstResult.results[0].backupId
  const secondId = secondResult.results[0].backupId
  const firstPath = firstResult.results[0].backupPath
  const secondPath = secondResult.results[0].backupPath
  const before = (await cleaner.listBackups(backupDir)).backups
  assert.equal(before.length, 2)
  const firstSize = before.find(backup => backup.id === firstId).sizeBytes
  const firstDiskSize = await directorySize(firstPath)

  const foreignDir = path.join(backupDir, 'not-a-backup')
  fs.mkdirSync(foreignDir, { recursive: true })
  fs.writeFileSync(path.join(foreignDir, 'personal.txt'), 'keep me')

  const result = await cleaner.deleteBackups({
    backupIds: [firstId, 'missing-backup', '../escape', 'not-a-backup'],
    backupDir,
  })
  assert.equal(result.ok, false)
  assert.equal(result.deletedCount, 1)
  assert.equal(result.failedCount, 3)
  assert.equal(result.freedBytes, firstDiskSize)
  assert.equal(result.freedBytes > firstSize, true)
  assert.equal(fs.existsSync(firstPath), false)
  assert.equal(fs.existsSync(secondPath), true)
  assert.equal(fs.existsSync(path.join(foreignDir, 'personal.txt')), true)
  assert.deepEqual(result.results.map(row => [row.backupId, row.status, row.code]), [
    [firstId, 'deleted', undefined],
    ['missing-backup', 'failed', 'not-found'],
    ['../escape', 'failed', 'invalid-backup-id'],
    ['not-a-backup', 'failed', 'invalid-backup'],
  ])
  const after = await cleaner.listBackups(backupDir)
  assert.deepEqual(after.backups.map(backup => backup.id), [secondId])

  // Deleting the remaining package works and leaves the folder ready for new backups.
  const rest = await cleaner.deleteBackups({ backupIds: [secondId], backupDir })
  assert.equal(rest.ok, true)
  assert.equal(rest.deletedCount, 1)
  assert.deepEqual((await cleaner.listBackups(backupDir)).backups, [])
  assert.equal(fs.existsSync(path.join(foreignDir, 'personal.txt')), true)
})

test('backup releases idle and running resident archived sessions before copying instead of skipping them', async (t) => {
  const { host, cleaner } = await fixture(t)
  const idle = sessionId(141)
  const running = sessionId(142)
  host.addSession(idle, { title: 'Idle resident backup', archived: true, logBytes: 200 })
  host.addSession(running, { title: 'Running resident backup', archived: true, logBytes: 250 })
  await host.ctx.agents.resume({ resumeSessionId: idle })
  await host.ctx.agents.resume({ resumeSessionId: running })
  host.ctx.agents.get(running).status = 'running'

  const listed = await cleaner.listArchived()
  const idleRow = listed.items.find(item => item.id === idle)
  const runningRow = listed.items.find(item => item.id === running)
  assert.equal(idleRow.status, 'idle-resident')
  assert.equal(idleRow.deletable, true)
  assert.equal(runningRow.status, 'busy')
  assert.equal(runningRow.deletable, true)

  const backupDir = path.join(host.root, 'resident-backups')
  const result = await cleaner.backupSessions({ ids: [idle, running], backupDir })
  assert.equal(result.ok, true)
  assert.equal(result.backedUpCount, 2)
  assert.equal(result.failedCount, 0)
  assert.equal(result.skippedCount, 0)
  assert.deepEqual(result.results.map(row => row.status), ['backed-up', 'backed-up'])
  assert.equal(result.results.every(row => row.releasedResident === true), true)
  assert.equal(result.results.every(row => typeof row.backupId === 'string' && fs.existsSync(row.backupPath)), true)
  assert.equal(fs.existsSync(path.join(host.dirs.sessions, '--C-work--', idle)), false)
  assert.equal(fs.existsSync(path.join(host.dirs.sessions, '--C-work--', running)), false)
  assert.equal(host.agentsLive.has(idle), false)
  assert.equal(host.agentsLive.has(running), false)
  assert.equal(host.sessionsLive.has(idle), false)
  assert.equal(host.sessionsLive.has(running), false)
  assert.deepEqual([...host.ctx.agents.disposeCalls].sort(), [idle, running].sort())
  const listedBackups = await cleaner.listBackups(backupDir)
  assert.equal(listedBackups.backups.length, 2)
  assert.deepEqual(listedBackups.backups.map(backup => backup.title).sort(), ['Idle resident backup', 'Running resident backup'].sort())
})
