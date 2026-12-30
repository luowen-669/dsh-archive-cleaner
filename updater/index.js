/**
 * Host half of dsh-archive-cleaner-updater.
 *
 * A tiny companion bundle that stays enabled while dsh-archive-cleaner is
 * disabled or unloadable. It only exposes one route that launches the main
 * plugin's standalone updater (`scripts/update-standalone.mjs`) in a child
 * process and returns its JSON result. No update logic lives here.
 */

import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { spawn } from 'node:child_process'

export const name = 'archive-cleaner-updater'

const ROUTE = '/archive-cleaner/standalone-update'
const PROTOCOL_HEADER = 'x-dsh-archive-cleaner'
const MAX_BODY_BYTES = 64 * 1024
const UPDATER_LOG_LIMIT = 256 * 1024
const UPDATER_TIMEOUT_MS = 330000

function headerText(value) {
  if (Array.isArray(value)) return String(value[0] ?? '')
  return String(value ?? '')
}

function isDirectory(candidate) {
  try {
    return fs.statSync(candidate).isDirectory()
  } catch {
    return false
  }
}

/** Resolve the main plugin's installation directory in this profile. */
function resolveTargetDir() {
  const fromEnv = process.env.DSH_ARCHIVE_CLEANER_DIR
  if (typeof fromEnv === 'string' && fromEnv !== '' && isDirectory(fromEnv)) return path.resolve(fromEnv)
  const candidates = []
  if (typeof process.env.DSH_PROFILE_DIR === 'string' && process.env.DSH_PROFILE_DIR !== '') {
    candidates.push(path.join(process.env.DSH_PROFILE_DIR, 'node_modules', 'dsh-archive-cleaner'))
  }
  const profile = typeof process.env.DSH_PROFILE === 'string' && process.env.DSH_PROFILE !== '' ? process.env.DSH_PROFILE : 'desktop'
  candidates.push(path.join(os.homedir(), '.dsh', 'profiles', profile, 'node_modules', 'dsh-archive-cleaner'))
  for (const candidate of candidates) {
    if (!isDirectory(candidate)) continue
    try { return fs.realpathSync(candidate) } catch { return path.resolve(candidate) }
  }
  return null
}

function sendJson(response, status, payload) {
  response.writeHead(status, {
    'cache-control': 'no-store',
    'content-type': 'application/json; charset=utf-8',
    'x-content-type-options': 'nosniff',
  })
  response.end(JSON.stringify(payload))
}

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

function runStandaloneUpdater(targetDir, check) {
  return new Promise((resolve) => {
    const script = path.join(targetDir, 'scripts', 'update-standalone.mjs')
    if (!fs.existsSync(script)) {
      resolve({
        exitCode: null, json: null,
        log: `The main plugin at ${targetDir} has no scripts/update-standalone.mjs. Update it once to 1.3.0 or newer first.`,
      })
      return
    }
    const args = [script, '--dir', targetDir, '--json']
    if (check) args.push('--check')
    let child
    try {
      child = spawn(process.execPath, args, {
        cwd: targetDir,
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

export function apply(ctx) {
  let updaterRun = null

  ctx.inject(['webServer'], (host) => {
    host.effect(() => host.webServer.register({
      kind: 'exact',
      path: ROUTE,
      handler: async (request, response) => {
        try {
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
          const targetDir = resolveTargetDir()
          if (targetDir === null) {
            sendJson(response, 200, { ok: false, error: 'target-not-found', message: 'dsh-archive-cleaner is not installed in this profile.' })
            return
          }
          if (updaterRun !== null) {
            sendJson(response, 409, { ok: false, error: 'update-in-progress', message: 'The updater is already running.' })
            return
          }
          const run = runStandaloneUpdater(targetDir, body.check === true)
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
              message: 'The updater did not return a result.', log: result.log,
            })
            return
          }
          sendJson(response, 200, { ...result.json, exitCode: result.exitCode, log: result.log })
        } catch (error) {
          if (!response.headersSent) {
            sendJson(response, 500, { ok: false, error: 'internal-error', message: error instanceof Error ? error.message : String(error) })
          } else {
            try { response.end() } catch { /* already closed */ }
          }
        }
      },
    }, 'archive-cleaner-updater.route'), 'archive-cleaner-updater: HTTP route')
  })
}
