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
import path from 'node:path'
import { fileURLToPath } from 'node:url'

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
  diagnostics: '/archive-cleaner/diagnostics',
  standaloneUpdate: '/archive-cleaner/standalone-update',
}
const PROTOCOL_HEADER = 'x-dsh-archive-cleaner'
const MAX_BODY_BYTES = 64 * 1024
const PACKAGE_ROOT = path.dirname(fileURLToPath(import.meta.url))
const UPDATER_SCRIPT = path.join(PACKAGE_ROOT, 'scripts', 'update-standalone.mjs')
const UPDATER_LOG_LIMIT = 256 * 1024
const UPDATER_TIMEOUT_MS = 330000

/**
 * Run the standalone updater as a separate process. The plugin only launches
 * the script that is also the folder-level entry point; no update logic, HTTP
 * client, or file replacement lives in the Host plugin.
 * @param {boolean} check
 * @returns {Promise<{exitCode: number | null, json: any, log: string}>}
 */
function runStandaloneUpdater(check) {
  return new Promise((resolve) => {
    const args = [UPDATER_SCRIPT, '--dir', PACKAGE_ROOT, '--json']
    if (check) args.push('--check')
    let child
    try {
      child = spawn(process.execPath, args, {
        cwd: PACKAGE_ROOT,
        env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' },
        stdio: ['ignore', 'pipe', 'pipe'],
        windowsHide: true,
      })
    } catch (error) {
      resolve({ exitCode: null, json: null, log: `Could not start the standalone updater: ${error instanceof Error ? error.message : String(error)}` })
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
      try { child.kill() } catch { /* already exited */ }
      finish({ exitCode: null, json: null, log: `${stderr}\nThe standalone updater did not finish within ${Math.round(UPDATER_TIMEOUT_MS / 1000)} seconds.` })
    }, UPDATER_TIMEOUT_MS)
    if (typeof timer.unref === 'function') timer.unref()
    child.stdout.on('data', (chunk) => { stdout = (stdout + chunk.toString('utf8')).slice(-UPDATER_LOG_LIMIT) })
    child.stderr.on('data', (chunk) => { stderr = (stderr + chunk.toString('utf8')).slice(-UPDATER_LOG_LIMIT) })
    child.on('error', (error) => finish({ exitCode: null, json: null, log: `${stderr}\n${error instanceof Error ? error.message : String(error)}` }))
    child.on('close', (code) => {
      let json = null
      try { json = JSON.parse(stdout.trim()) } catch { /* non-JSON output is reported through log and exit code */ }
      finish({ exitCode: code, json, log: stderr.trim() })
    })
  })
}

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
      'Inspect or permanently delete archived DSH sessions. Archived sessions are hidden from normal views but their logs remain on disk. '
      + 'action="list" returns the archive set. action="delete" irreversibly deletes the specified archived sessionIds, or every archived session when all=true. '
      + 'Deletion removes the session log, projection cache, workspace/archive registry entries, and attachments referenced only by the deleted sessions. '
      + 'Only archived sessions can be deleted; unarchived sessions are skipped. On DSH 0.4 a resident archived session is stopped and released before removal: the plugin disposes the Agent handles it tracked, then the Host stops remaining activity and takes the write locks; a subagent or side-conversation descendant set is deleted with its root. The Session executing this request, and a live holder the plugin has no handle for, are skipped. Prefer listing first, then delete with explicit sessionIds.',
    parameters: {
      type: 'object',
      additionalProperties: false,
      properties: {
        action: {
          type: 'string',
          enum: ['list', 'delete'],
          description: 'list archived sessions, or delete them permanently.',
        },
        sessionIds: {
          type: 'array',
          items: { type: 'string' },
          description: 'Archived session ids to delete permanently. Required for action="delete" unless all=true.',
        },
        all: {
          type: 'boolean',
          description: 'With action="delete", permanently delete every currently archived session. Mutually exclusive with sessionIds.',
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
      if (args.action !== 'delete') {
        return { ok: false, action: String(args.action ?? ''), text: 'ERROR: action must be "list" or "delete".' }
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
  let updaterRun = null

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
          const payload = {
            ok: true,
            version: cleaner.version,
            count: listed.count,
            items: listed.items,
            deleting: listed.busy,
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
              sendJson(response, 400, { ok: false, error: 'invalid-request', message: error.message })
              return
            }
            throw error
          }
          sendJson(response, 200, result)
        },
      }, 'archive-cleaner.delete')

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

      register({
        kind: 'exact',
        path: ROUTE.standaloneUpdate,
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
          if (body === null || typeof body !== 'object' || Array.isArray(body)) {
            sendJson(response, 400, { ok: false, error: 'invalid-request', message: 'The body must be a JSON object.' })
            return
          }
          if (body.check !== undefined && typeof body.check !== 'boolean') {
            sendJson(response, 400, { ok: false, error: 'invalid-request', message: 'check must be a boolean.' })
            return
          }
          if (updaterRun !== null) {
            sendJson(response, 409, { ok: false, error: 'update-in-progress', message: 'The standalone updater is already running.' })
            return
          }
          const run = runStandaloneUpdater(body.check === true)
          updaterRun = run
          let result
          try {
            result = await run
          } finally {
            updaterRun = null
          }
          if (result.json === null) {
            sendJson(response, 200, {
              ok: false, error: 'updater-failed', exitCode: result.exitCode,
              message: 'The standalone updater did not return a result.', log: result.log,
            })
            return
          }
          sendJson(response, 200, { ...result.json, exitCode: result.exitCode, log: result.log })
        },
      }, 'archive-cleaner.standalone-update')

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
