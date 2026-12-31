/**
 * Host half of dsh-archive-cleaner.
 *
 * One operation, two callers:
 *   - the browser dialog uses the same-origin routes below;
 *   - the agent uses the `archived_sessions` tool.
 * Both call the single implementation in ./lib/cleaner.js.
 */

import { createArchiveCleaner } from './lib/cleaner.js'
import { spawn } from 'node:child_process'

export const name = 'archive-cleaner'
export const inject = [
  'workspaceRegistry',
  'sessionPersistence',
  'sessionQuery',
  'sessionProjectionCache',
  'sessions',
  'agents',
]

const ROUTE = {
  state: '/archive-cleaner/state',
  delete: '/archive-cleaner/delete',
  backup: '/archive-cleaner/backup',
  restore: '/archive-cleaner/restore',
  deleteBackup: '/archive-cleaner/delete-backup',
  settings: '/archive-cleaner/settings',
  pickDirectory: '/archive-cleaner/pick-directory',
  diagnostics: '/archive-cleaner/diagnostics',
}
const PROTOCOL_HEADER = 'x-dsh-archive-cleaner'
const MAX_BODY_BYTES = 64 * 1024
/**
 * @param {string | string[] | undefined} value
 */
function headerText(value) {
  if (Array.isArray(value)) return String(value[0] ?? '')
  return String(value ?? '')
}

/**
 * @param {any} response
 */
function denyCrossOrigin(response) {
  response.writeHead(403, {
    'cache-control': 'no-store',
    'content-type': 'application/json; charset=utf-8',
    'x-content-type-options': 'nosniff',
  })
  response.end(JSON.stringify({ ok: false, error: 'forbidden', message: 'Cross-origin requests are not accepted.' }))
}

/**
 * Same-origin gate for the browser route. The Host web server has already
 * authenticated the session cookie; this additionally refuses a cross-site
 * page that rides that cookie.
 * @param {any} request
 * @param {any} response
 */
function allowBrowserRequest(request, response) {
  const headers = request?.headers ?? {}
  const site = headerText(headers['sec-fetch-site']).toLowerCase()
  if (site === 'cross-site') {
    denyCrossOrigin(response)
    return false
  }
  const origin = headerText(headers.origin).trim()
  if (origin === 'null') {
    denyCrossOrigin(response)
    return false
  }
  if (origin === '') return true
  let originHost
  try {
    originHost = new URL(origin).host
  } catch {
    denyCrossOrigin(response)
    return false
  }
  const host = headerText(headers.host).trim()
  if (host === '' || originHost.toLowerCase() !== host.toLowerCase()) {
    denyCrossOrigin(response)
    return false
  }
  return true
}

/**
 * @param {any} response
 * @param {number} status
 * @param {unknown} payload
 */
function sendJson(response, status, payload) {
  response.writeHead(status, {
    'cache-control': 'no-store',
    'content-type': 'application/json; charset=utf-8',
    'x-content-type-options': 'nosniff',
  })
  response.end(JSON.stringify(payload))
}

/**
 * @param {any} request
 * @param {number} limit
 */
async function readJsonBody(request, limit) {
  const chunks = []
  let size = 0
  for await (const chunk of request) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)
    size += buffer.length
    if (size > limit) {
      const error = new Error('Request body is too large.')
      error.code = 'BODY_TOO_LARGE'
      throw error
    }
    chunks.push(buffer)
  }
  const raw = Buffer.concat(chunks).toString('utf8').trim()
  if (raw === '') throw Object.assign(new Error('A JSON body is required.'), { code: 'INVALID_JSON' })
  try {
    return JSON.parse(raw)
  } catch {
    throw Object.assign(new Error('The request body is not valid JSON.'), { code: 'INVALID_JSON' })
  }
}

/**
 * @param {number} bytes
 */
function formatBytes(bytes) {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB', 'TB']
  let value = bytes
  let unit = 0
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024
    unit += 1
  }
  const digits = unit === 0 ? 0 : value >= 10 ? 1 : 2
  return `${value.toFixed(digits)} ${units[unit]}`
}

/**
 * Run one native folder picker process with a bounded lifetime.
 * @param {string} command
 * @param {string[]} args
 * @param {Record<string, string>} env
 * @param {number} timeoutMs
 */
function runPicker(command, args, env, timeoutMs) {
  return new Promise((resolve) => {
    let child
    try {
      child = spawn(command, args, {
        env: { ...process.env, ...env },
        windowsHide: true,
        stdio: ['ignore', 'pipe', 'pipe'],
      })
    } catch (error) {
      resolve({ ok: false, missing: true, message: error instanceof Error ? error.message : String(error) })
      return
    }
    let stdout = ''
    let stderr = ''
    let settled = false
    const finish = (value) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      resolve(value)
    }
    const timer = setTimeout(() => {
      try { child.kill() } catch { /* already gone */ }
      finish({ ok: false, code: 'picker-timeout', message: 'The folder picker did not finish in time.' })
    }, timeoutMs)
    if (typeof timer.unref === 'function') timer.unref()
    child.stdout.on('data', chunk => { stdout += String(chunk) })
    child.stderr.on('data', chunk => { stderr += String(chunk) })
    child.on('error', (error) => {
      finish({ ok: false, missing: error?.code === 'ENOENT', message: error instanceof Error ? error.message : String(error) })
    })
    child.on('close', (code) => {
      if (code === 0) finish({ ok: true, path: stdout.trim() })
      else finish({ ok: false, code: 'picker-failed', message: stderr.trim() || `Folder picker exited with code ${String(code)}.` })
    })
  })
}

/**
 * Open the operating system's folder picker for the Host user. Typing a path
 * remains available everywhere, so a missing picker is never fatal.
 * @param {string | undefined} initialDir
 */
async function pickDirectory(initialDir) {
  const timeoutMs = 10 * 60 * 1000
  if (process.platform === 'win32') {
    const script = [
      'Add-Type -AssemblyName System.Windows.Forms',
      '$dialog = New-Object System.Windows.Forms.FolderBrowserDialog',
      "$dialog.Description = 'Select a folder for DSH archive backups'",
      "$dialog.ShowNewFolderButton = $true",
      'if ($env:DSH_PICK_INITIAL -and (Test-Path -LiteralPath $env:DSH_PICK_INITIAL)) { $dialog.SelectedPath = $env:DSH_PICK_INITIAL }',
      'if ($dialog.ShowDialog() -eq [System.Windows.Forms.DialogResult]::OK) { [Console]::Out.Write($dialog.SelectedPath) }',
    ].join('; ')
    const result = await runPicker('powershell.exe', ['-NoProfile', '-STA', '-Command', script], { DSH_PICK_INITIAL: initialDir ?? '' }, timeoutMs)
    if (!result.ok) return result
    return { ok: true, cancelled: result.path === '', ...(result.path === '' ? {} : { path: result.path }) }
  }
  if (process.platform === 'darwin') {
    const script = 'POSIX path of (choose folder with prompt "Select a folder for DSH archive backups")'
    const result = await runPicker('osascript', ['-e', script], {}, timeoutMs)
    if (!result.ok) return result
    return { ok: true, cancelled: result.path === '', ...(result.path === '' ? {} : { path: result.path }) }
  }
  const zenityArgs = ['--file-selection', '--directory', '--title=Select a folder for DSH archive backups']
  if (typeof initialDir === 'string' && initialDir !== '') zenityArgs.push(`--filename=${initialDir.replace(/[\\/]+$/, '')}/`)
  let result = await runPicker('zenity', zenityArgs, {}, timeoutMs)
  if (!result.ok && result.missing) {
    const kdialogArgs = ['--getexistingdirectory', initialDir ?? '.', '--title', 'Select a folder for DSH archive backups']
    result = await runPicker('kdialog', kdialogArgs, {}, timeoutMs)
  }
  if (!result.ok) {
    return {
      ok: false,
      code: 'picker-unavailable',
      message: 'No native folder picker is available here. Type or paste the folder path instead.',
    }
  }
  return { ok: true, cancelled: result.path === '', ...(result.path === '' ? {} : { path: result.path }) }
}

/**
 * @param {string} id
 * @param {any} item
 */
function describeToolRow(id, item) {
  const title = typeof item?.title === 'string' && item.title !== '' ? item.title : '(untitled)'
  const status = item?.deletable === false
    ? ` — not deletable now: ${item.reason ?? 'busy'}${typeof item.error === 'string' ? ` (${item.error})` : ''}`
    : ''
  return `- ${id} — ${title}${status}`
}

/**
 * @param {any} args
 */
function toolListText(args) {
  const lines = args.map((item, index) => `${index + 1}. ${describeToolRow(item.id, item).slice(2)}`)
  return `Archived sessions: ${args.length}\n${lines.join('\n')}`
}

/**
 * @param {any} cleaner
 * @returns {any}
 */
function buildTool(cleaner) {
  return {
    name: 'archived_sessions',
    description:
      'Inspect, back up, restore, or permanently delete archived DSH sessions. Archived sessions are hidden from normal views but their logs remain on disk. '
      + 'action="list" returns the archive set. action="backup" writes verified backup packages for the specified archived sessionIds (or every archived session when all=true) to backupDir, then removes those originals from DSH; the backup folder is user-selectable and defaults to the saved setting. '
      + 'action="list_backups" lists valid backup packages in backupDir. action="restore" restores the specified backupIds from backupDir back into the normal usable workspace list without overwriting existing sessions. action="delete_backup" permanently removes the specified backup packages from backupDir. '
      + 'action="delete" irreversibly deletes the specified archived sessionIds, or every archived session when all=true, without creating a backup. '
      + 'Deletion removes the session log, projection cache, workspace/archive registry entries, and attachments referenced only by the deleted sessions. '
      + 'Only archived sessions can be deleted; unarchived sessions are skipped. On DSH 0.4 a resident archived session is stopped and released before removal: the plugin disposes the Agent handles it tracked, then the Host stops remaining activity and takes the write locks; a subagent or side-conversation descendant set is deleted with its root. The Session executing this request, and a live holder the plugin has no handle for, are skipped. Prefer listing first, then delete with explicit sessionIds.',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        action: {
          type: 'string',
          enum: ['list', 'delete', 'backup', 'list_backups', 'restore', 'delete_backup'],
          description: 'list archived sessions, delete them permanently, back them up, list backups, restore backups, or delete backup packages.',
        },
        sessionIds: {
          type: 'array',
          items: { type: 'string' },
          description: 'Archived session ids to delete or back up. Required for action="delete" or "backup" unless all=true.',
        },
        all: {
          type: 'boolean',
          description: 'With action="delete" or "backup", apply to every currently archived session. Mutually exclusive with sessionIds.',
        },
        backupDir: {
          type: 'string',
          description: 'Absolute folder for backup packages. Optional for backup, list_backups, and restore; when omitted the saved folder setting is used. When provided it is saved as the new default.',
        },
        backupIds: {
          type: 'array',
          items: { type: 'string' },
          description: 'Backup package ids returned by action="list_backups". Required for action="restore" and action="delete_backup".',
        },
      },
      required: ['action'],
    },
    output: {
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          ok: { type: 'boolean' },
          action: { type: 'string' },
          text: { type: 'string' },
          summary: {},
        },
        required: ['ok', 'action', 'text'],
      },
      render(_args, value) {
        return [{ type: 'text', text: String(value?.text ?? '') }]
      },
    },
    async execute(rawArgs) {
      const args = rawArgs !== null && typeof rawArgs === 'object' ? rawArgs : {}
      if (args.action === 'list') {
        const listed = await cleaner.listArchived()
        const text = listed.count === 0 ? 'Archived sessions: 0' : toolListText(listed.items)
        return {
          ok: true,
          action: 'list',
          text,
          summary: { count: listed.count, items: listed.items },
        }
      }
      if (args.action === 'list_backups') {
        if (args.backupDir !== undefined && typeof args.backupDir !== 'string') {
          return { ok: false, action: 'list_backups', text: 'ERROR: backupDir must be a string.' }
        }
        try {
          const listed = await cleaner.listBackups(args.backupDir)
          const lines = [`Backup folder: ${listed.backupDir}`, `Backups: ${listed.backups.length}`]
          for (const backup of listed.backups) {
            lines.push(`- ${backup.id} — ${backup.title ?? '(untitled)'} [${backup.rootId}] ${formatBytes(backup.sizeBytes)} created ${backup.createdAt}`)
          }
          return { ok: true, action: 'list_backups', text: lines.join('\n'), summary: listed }
        } catch (error) {
          return { ok: false, action: 'list_backups', text: `ERROR: ${error instanceof Error ? error.message : String(error)}` }
        }
      }
      if (args.action === 'backup') {
        const hasIds = Array.isArray(args.sessionIds) && args.sessionIds.length > 0
        const all = args.all === true
        if (hasIds && all) return { ok: false, action: 'backup', text: 'ERROR: provide either sessionIds or all=true, not both.' }
        if (!hasIds && !all) return { ok: false, action: 'backup', text: 'ERROR: action="backup" needs a non-empty sessionIds array or all=true.' }
        if (args.sessionIds !== undefined && !Array.isArray(args.sessionIds)) {
          return { ok: false, action: 'backup', text: 'ERROR: sessionIds must be an array of strings.' }
        }
        if (args.backupDir !== undefined && typeof args.backupDir !== 'string') {
          return { ok: false, action: 'backup', text: 'ERROR: backupDir must be a string.' }
        }
        try {
          const result = await cleaner.backupSessions({
            ...(all ? { all: true } : { ids: args.sessionIds }),
            ...(args.backupDir === undefined ? {} : { backupDir: args.backupDir }),
          })
          const lines = [
            `Backed up and removed ${result.backedUpCount} archived session(s); backup-only ${result.backupOnlyCount}; failed ${result.failedCount}; skipped ${result.skippedCount}; reclaimed ${formatBytes(result.freedBytes)}. Remaining archived: ${result.remainingArchived.length}. Backup folder: ${result.backupDir}`,
          ]
          for (const row of result.results) {
            const label = typeof row.title === 'string' && row.title !== '' ? ` — ${row.title}` : ''
            if (row.status === 'backed-up') lines.push(`- BACKED UP ${row.id}${label} -> ${row.backupId}${row.releasedResident ? ' (resident released first)' : ''}`)
            else if (row.status === 'backup-only') lines.push(`- BACKUP ONLY ${row.id}${label} -> ${row.backupId}: original not removed (${row.code}: ${row.message ?? ''})`)
            else if (row.status === 'failed') lines.push(`- FAILED ${row.id}${label}: ${row.code}: ${row.message ?? ''}`)
            else lines.push(`- SKIPPED ${row.id}${label}: ${row.code}: ${row.message ?? ''}`)
          }
          return { ok: result.ok, action: 'backup', text: lines.join('\n'), summary: result }
        } catch (error) {
          return { ok: false, action: 'backup', text: `ERROR: ${error instanceof Error ? error.message : String(error)}` }
        }
      }
      if (args.action === 'restore') {
        if (!Array.isArray(args.backupIds) || args.backupIds.length === 0 || args.backupIds.some(id => typeof id !== 'string' || id === '')) {
          return { ok: false, action: 'restore', text: 'ERROR: action="restore" needs a non-empty backupIds array of strings.' }
        }
        if (args.backupDir !== undefined && typeof args.backupDir !== 'string') {
          return { ok: false, action: 'restore', text: 'ERROR: backupDir must be a string.' }
        }
        try {
          const result = await cleaner.restoreBackups({
            backupIds: args.backupIds,
            ...(args.backupDir === undefined ? {} : { backupDir: args.backupDir }),
          })
          const lines = [
            `Restored ${result.restoredCount} backup(s) into the normal workspace; skipped ${result.skippedCount}; failed ${result.failedCount}. Remaining archived: ${result.remainingArchived.length}. Backup folder: ${result.backupDir}`,
          ]
          for (const row of result.results) {
            const label = typeof row.title === 'string' && row.title !== '' ? ` — ${row.title}` : ''
            if (row.status === 'restored') lines.push(`- RESTORED ${row.backupId}${label} (${row.rootId})`)
            else if (row.status === 'failed') lines.push(`- FAILED ${row.backupId}${label}: ${row.code}: ${row.message ?? ''}`)
            else lines.push(`- SKIPPED ${row.backupId}${label}: ${row.code}: ${row.message ?? ''}`)
          }
          return { ok: result.ok, action: 'restore', text: lines.join('\n'), summary: result }
        } catch (error) {
          return { ok: false, action: 'restore', text: `ERROR: ${error instanceof Error ? error.message : String(error)}` }
        }
      }
      if (args.action === 'delete_backup') {
        if (!Array.isArray(args.backupIds) || args.backupIds.length === 0 || args.backupIds.some(id => typeof id !== 'string' || id === '')) {
          return { ok: false, action: 'delete_backup', text: 'ERROR: action="delete_backup" needs a non-empty backupIds array of strings.' }
        }
        if (args.backupDir !== undefined && typeof args.backupDir !== 'string') {
          return { ok: false, action: 'delete_backup', text: 'ERROR: backupDir must be a string.' }
        }
        try {
          const result = await cleaner.deleteBackups({
            backupIds: args.backupIds,
            ...(args.backupDir === undefined ? {} : { backupDir: args.backupDir }),
          })
          const lines = [
            `Deleted ${result.deletedCount} backup package(s); failed ${result.failedCount}; reclaimed ${formatBytes(result.freedBytes)}. Backup folder: ${result.backupDir}`,
          ]
          for (const row of result.results) {
            const label = typeof row.title === 'string' && row.title !== '' ? ` — ${row.title}` : ''
            if (row.status === 'deleted') lines.push(`- DELETED BACKUP ${row.backupId}${label} (${formatBytes(row.freedBytes ?? 0)})`)
            else lines.push(`- FAILED ${row.backupId}${label}: ${row.code}: ${row.message ?? ''}`)
          }
          return { ok: result.ok, action: 'delete_backup', text: lines.join('\n'), summary: result }
        } catch (error) {
          return { ok: false, action: 'delete_backup', text: `ERROR: ${error instanceof Error ? error.message : String(error)}` }
        }
      }
      if (args.action !== 'delete') {
        return { ok: false, action: String(args.action ?? ''), text: 'ERROR: action must be "list", "delete", "backup", "list_backups", "restore", or "delete_backup".' }
      }
      const hasIds = Array.isArray(args.sessionIds) && args.sessionIds.length > 0
      const all = args.all === true
      if (hasIds && all) {
        return { ok: false, action: 'delete', text: 'ERROR: provide either sessionIds or all=true, not both.' }
      }
      if (!hasIds && !all) {
        return { ok: false, action: 'delete', text: 'ERROR: action="delete" needs a non-empty sessionIds array or all=true.' }
      }
      if (args.sessionIds !== undefined && !Array.isArray(args.sessionIds)) {
        return { ok: false, action: 'delete', text: 'ERROR: sessionIds must be an array of strings.' }
      }
      const result = await cleaner.deleteSessions(all ? { all: true } : { ids: args.sessionIds })
      const lines = [
        `Deleted ${result.deletedCount} archived session(s); failed ${result.failedCount}; skipped ${result.skippedCount}; reclaimed ${formatBytes(result.freedBytes)}. Remaining archived: ${result.remainingArchived.length}.`,
      ]
      for (const row of result.results) {
        const label = typeof row.title === 'string' && row.title !== '' ? ` — ${row.title}` : ''
        if (row.status === 'deleted') {
          lines.push(`- DELETED ${row.id}${label}${row.wasMissingOnDisk ? ' (registry entry only; files were already absent)' : ''}${row.releasedResident ? ' (idle resident released first)' : ''}`)
        } else if (row.status === 'failed') {
          lines.push(`- FAILED ${row.id}${label}: ${row.code}: ${row.message ?? ''}`)
        } else {
          lines.push(`- SKIPPED ${row.id}${label}: ${row.code}: ${row.message ?? ''}`)
        }
      }
      const a = result.attachments
      if (a.candidates > 0 || a.skipped) {
        lines.push(a.skipped
          ? `Attachments: reclamation skipped (${a.reason ?? 'unknown reason'}).`
          : `Attachments: ${a.orphanObjects} orphan object(s), ${a.removedFiles} file(s), ${formatBytes(a.freedBytes)}; derived request-image cache files cleared: ${a.clearedRequestImageCacheFiles}.`)
      }
      return {
        ok: result.ok,
        action: 'delete',
        text: lines.join('\n'),
        summary: {
          deletedCount: result.deletedCount,
          failedCount: result.failedCount,
          skippedCount: result.skippedCount,
          freedBytes: result.freedBytes,
          remainingArchived: result.remainingArchived,
          results: result.results,
          attachments: result.attachments,
        },
      }
    },
  }
}

/**
 * @param {any} ctx
 */
export function apply(ctx) {
  const cleaner = createArchiveCleaner(ctx, { logger: ctx.logger ?? console })
  ctx.effect(() => () => cleaner.dispose(), 'archive-cleaner: tracked Agent handles')

  // Browser-facing same-origin API.
  ctx.inject(['webServer'], (host) => {
    host.effect(() => {
      const disposers = []
      const track = (disposer) => {
        if (typeof disposer === 'function') disposers.push(disposer)
        else if (disposer !== undefined && typeof disposer.dispose === 'function') disposers.push(() => disposer.dispose())
        return disposer
      }
      const register = (spec, label) => track(host.webServer.register({
        ...spec,
        handler: async (request, response) => {
          if (!allowBrowserRequest(request, response)) return
          try {
            return await spec.handler(request, response)
          } catch (error) {
            host.logger?.warn?.(`[archive-cleaner] ${label} failed: ${error instanceof Error ? error.stack ?? error.message : String(error)}`)
            if (!response.headersSent) {
              sendJson(response, 500, { ok: false, error: 'internal-error', message: error instanceof Error ? error.message : String(error) })
            } else {
              try { response.end() } catch { /* already closed */ }
            }
          }
        },
      }, label))

      const readPostJson = async (request, response) => {
        if (headerText(request.headers[PROTOCOL_HEADER]) !== '1') {
          sendJson(response, 400, { ok: false, error: 'missing-protocol-header', message: 'Missing archive-cleaner request header.' })
          return undefined
        }
        const contentType = headerText(request.headers['content-type']).toLowerCase()
        if (!contentType.startsWith('application/json')) {
          sendJson(response, 415, { ok: false, error: 'unsupported-media-type', message: 'Content-Type must be application/json.' })
          return undefined
        }
        try {
          return await readJsonBody(request, MAX_BODY_BYTES)
        } catch (error) {
          const tooLarge = error?.code === 'BODY_TOO_LARGE'
          sendJson(response, tooLarge ? 413 : 400, {
            ok: false,
            error: tooLarge ? 'body-too-large' : 'invalid-json',
            message: error instanceof Error ? error.message : String(error),
          })
          return undefined
        }
      }

      register({
        kind: 'exact',
        path: ROUTE.state,
        handler: async (request, response) => {
          if (request.method !== 'GET' && request.method !== 'HEAD') {
            response.writeHead(405, { allow: 'GET, HEAD', 'cache-control': 'no-store' })
            response.end()
            return
          }
          const listed = await cleaner.listArchived()
          const settings = await cleaner.getSettings()
          let backupDir = settings.backupDir
          let backups = []
          let backupsError = null
          let requestedDir = null
          try {
            requestedDir = new URL(request.url ?? '/', 'http://127.0.0.1').searchParams.get('backupDir')
          } catch { /* malformed URL falls back to the saved folder */ }
          if (requestedDir !== null && requestedDir !== '') {
            try {
              const scanned = await cleaner.listBackups(requestedDir)
              backupDir = scanned.backupDir
              backups = scanned.backups
            } catch (error) {
              backupsError = error instanceof Error ? error.message : String(error)
            }
          } else {
            try {
              backups = (await cleaner.listBackups(backupDir)).backups
            } catch (error) {
              backupsError = error instanceof Error ? error.message : String(error)
            }
          }
          const payload = {
            ok: true,
            version: cleaner.version,
            count: listed.count,
            items: listed.items,
            deleting: listed.busy,
            settings: { backupDir, defaultBackupDir: settings.defaultBackupDir },
            backups,
            backupsError,
          }
          if (request.method === 'HEAD') {
            response.writeHead(200, { 'cache-control': 'no-store', 'content-type': 'application/json; charset=utf-8' })
            response.end()
            return
          }
          sendJson(response, 200, payload)
        },
      }, 'archive-cleaner.state')

      register({
        kind: 'exact',
        path: ROUTE.delete,
        handler: async (request, response) => {
          if (request.method !== 'POST') {
            response.writeHead(405, { allow: 'POST', 'cache-control': 'no-store' })
            response.end()
            return
          }
          if (headerText(request.headers[PROTOCOL_HEADER]) !== '1') {
            sendJson(response, 400, { ok: false, error: 'missing-protocol-header', message: 'Missing archive-cleaner request header.' })
            return
          }
          const contentType = headerText(request.headers['content-type']).toLowerCase()
          if (!contentType.startsWith('application/json')) {
            sendJson(response, 415, { ok: false, error: 'unsupported-media-type', message: 'Content-Type must be application/json.' })
            return
          }
          let body
          try {
            body = await readJsonBody(request, MAX_BODY_BYTES)
          } catch (error) {
            const tooLarge = error?.code === 'BODY_TOO_LARGE'
            sendJson(response, tooLarge ? 413 : 400, {
              ok: false,
              error: tooLarge ? 'body-too-large' : 'invalid-json',
              message: error instanceof Error ? error.message : String(error),
            })
            return
          }
          const all = body !== null && typeof body === 'object' && body.all === true
          const ids = body !== null && typeof body === 'object' && Array.isArray(body.ids) ? body.ids : undefined
          if ((all && ids !== undefined) || (!all && (ids === undefined || ids.length === 0))) {
            sendJson(response, 400, { ok: false, error: 'invalid-request', message: 'Send either a non-empty ids array or all: true.' })
            return
          }
          if (ids !== undefined && (ids.length > 10000 || ids.some(id => typeof id !== 'string' || id.length === 0))) {
            sendJson(response, 400, { ok: false, error: 'invalid-request', message: 'ids must contain non-empty strings.' })
            return
          }
          let result
          try {
            result = await cleaner.deleteSessions(all ? { all: true } : { ids })
          } catch (error) {
            if (error?.code === 'INVALID_REQUEST') {
              sendJson(response, 400, { ok: false, error: 'invalid-request', code: error.code, message: error.message })
              return
            }
            throw error
          }
          sendJson(response, 200, result)
        },
      }, 'archive-cleaner.delete')

      register({
        kind: 'exact',
        path: ROUTE.backup,
        handler: async (request, response) => {
          if (request.method !== 'POST') {
            response.writeHead(405, { allow: 'POST', 'cache-control': 'no-store' })
            response.end()
            return
          }
          const body = await readPostJson(request, response)
          if (body === undefined) return
          const all = body !== null && typeof body === 'object' && body.all === true
          const ids = body !== null && typeof body === 'object' && Array.isArray(body.ids) ? body.ids : undefined
          if ((all && ids !== undefined) || (!all && (ids === undefined || ids.length === 0))) {
            sendJson(response, 400, { ok: false, error: 'invalid-request', message: 'Send either a non-empty ids array or all: true.' })
            return
          }
          if (ids !== undefined && (ids.length > 10000 || ids.some(id => typeof id !== 'string' || id.length === 0))) {
            sendJson(response, 400, { ok: false, error: 'invalid-request', message: 'ids must contain non-empty strings.' })
            return
          }
          const backupDir = body !== null && typeof body === 'object' ? body.backupDir : undefined
          if (backupDir !== undefined && (typeof backupDir !== 'string' || backupDir.length > 4096)) {
            sendJson(response, 400, { ok: false, error: 'invalid-request', message: 'backupDir must be a path string.' })
            return
          }
          try {
            const result = await cleaner.backupSessions({
              ...(all ? { all: true } : { ids }),
              ...(backupDir === undefined ? {} : { backupDir }),
            })
            sendJson(response, 200, result)
          } catch (error) {
            if (error?.code === 'INVALID_REQUEST' || String(error?.code ?? '').startsWith('BACKUP_DIR_')) {
              sendJson(response, 400, { ok: false, error: 'invalid-request', code: error.code, message: error.message })
              return
            }
            throw error
          }
        },
      }, 'archive-cleaner.backup')

      register({
        kind: 'exact',
        path: ROUTE.restore,
        handler: async (request, response) => {
          if (request.method !== 'POST') {
            response.writeHead(405, { allow: 'POST', 'cache-control': 'no-store' })
            response.end()
            return
          }
          const body = await readPostJson(request, response)
          if (body === undefined) return
          const backupIds = body !== null && typeof body === 'object' && Array.isArray(body.backupIds) ? body.backupIds : undefined
          if (backupIds === undefined || backupIds.length === 0 || backupIds.length > 1000 || backupIds.some(id => typeof id !== 'string' || id.length === 0 || id.length > 256)) {
            sendJson(response, 400, { ok: false, error: 'invalid-request', message: 'backupIds must be a non-empty array of backup ids.' })
            return
          }
          const backupDir = body !== null && typeof body === 'object' ? body.backupDir : undefined
          if (backupDir !== undefined && (typeof backupDir !== 'string' || backupDir.length > 4096)) {
            sendJson(response, 400, { ok: false, error: 'invalid-request', message: 'backupDir must be a path string.' })
            return
          }
          try {
            const result = await cleaner.restoreBackups({
              backupIds,
              ...(backupDir === undefined ? {} : { backupDir }),
            })
            sendJson(response, 200, result)
          } catch (error) {
            if (error?.code === 'INVALID_REQUEST' || String(error?.code ?? '').startsWith('BACKUP_DIR_')) {
              sendJson(response, 400, { ok: false, error: 'invalid-request', code: error.code, message: error.message })
              return
            }
            throw error
          }
        },
      }, 'archive-cleaner.restore')

      register({
        kind: 'exact',
        path: ROUTE.deleteBackup,
        handler: async (request, response) => {
          if (request.method !== 'POST') {
            response.writeHead(405, { allow: 'POST', 'cache-control': 'no-store' })
            response.end()
            return
          }
          const body = await readPostJson(request, response)
          if (body === undefined) return
          const backupIds = body !== null && typeof body === 'object' && Array.isArray(body.backupIds) ? body.backupIds : undefined
          if (backupIds === undefined || backupIds.length === 0 || backupIds.length > 1000 || backupIds.some(id => typeof id !== 'string' || id.length === 0 || id.length > 256)) {
            sendJson(response, 400, { ok: false, error: 'invalid-request', message: 'backupIds must be a non-empty array of backup ids.' })
            return
          }
          const backupDir = body !== null && typeof body === 'object' ? body.backupDir : undefined
          if (backupDir !== undefined && (typeof backupDir !== 'string' || backupDir.length > 4096)) {
            sendJson(response, 400, { ok: false, error: 'invalid-request', message: 'backupDir must be a path string.' })
            return
          }
          try {
            const result = await cleaner.deleteBackups({
              backupIds,
              ...(backupDir === undefined ? {} : { backupDir }),
            })
            sendJson(response, 200, result)
          } catch (error) {
            if (error?.code === 'INVALID_REQUEST' || String(error?.code ?? '').startsWith('BACKUP_DIR_')) {
              sendJson(response, 400, { ok: false, error: 'invalid-request', code: error.code, message: error.message })
              return
            }
            throw error
          }
        },
      }, 'archive-cleaner.delete-backup')

      register({
        kind: 'exact',
        path: ROUTE.settings,
        handler: async (request, response) => {
          if (request.method !== 'POST') {
            response.writeHead(405, { allow: 'POST', 'cache-control': 'no-store' })
            response.end()
            return
          }
          const body = await readPostJson(request, response)
          if (body === undefined) return
          const backupDir = body !== null && typeof body === 'object' ? body.backupDir : undefined
          if (typeof backupDir !== 'string' || backupDir.length > 4096) {
            sendJson(response, 400, { ok: false, error: 'invalid-request', message: 'backupDir must be a path string.' })
            return
          }
          try {
            const saved = await cleaner.saveBackupDir(backupDir)
            const scanned = await cleaner.listBackups(saved)
            const settings = await cleaner.getSettings()
            sendJson(response, 200, { ok: true, settings, backups: scanned.backups })
          } catch (error) {
            if (String(error?.code ?? '').startsWith('BACKUP_DIR_')) {
              sendJson(response, 400, { ok: false, error: 'invalid-backup-dir', code: error.code, message: error.message })
              return
            }
            throw error
          }
        },
      }, 'archive-cleaner.settings')

      register({
        kind: 'exact',
        path: ROUTE.pickDirectory,
        handler: async (request, response) => {
          if (request.method !== 'POST') {
            response.writeHead(405, { allow: 'POST', 'cache-control': 'no-store' })
            response.end()
            return
          }
          const body = await readPostJson(request, response)
          if (body === undefined) return
          const initialDir = body !== null && typeof body === 'object' ? body.initialDir : undefined
          if (initialDir !== undefined && (typeof initialDir !== 'string' || initialDir.length > 4096)) {
            sendJson(response, 400, { ok: false, error: 'invalid-request', message: 'initialDir must be a path string.' })
            return
          }
          const picked = await pickDirectory(initialDir)
          sendJson(response, 200, picked)
        },
      }, 'archive-cleaner.pick-directory')

      register({
        kind: 'exact',
        path: ROUTE.diagnostics,
        handler: async (request, response) => {
          if (request.method !== 'GET') {
            response.writeHead(405, { allow: 'GET', 'cache-control': 'no-store' })
            response.end()
            return
          }
          sendJson(response, 200, { ok: true, diagnostics: cleaner.diagnostics() })
        },
      }, 'archive-cleaner.diagnostics')

      return () => {
        for (const dispose of disposers.reverse()) {
          try { dispose() } catch { /* already released by the server */ }
        }
      }
    }, 'archive-cleaner: HTTP routes')
  })

  // Model-facing caller of the same operation.
  ctx.inject(['tools'], (host) => {
    host.effect(() => host.tools.register(buildTool(cleaner)), 'archive-cleaner: archived_sessions tool')
  })
}
